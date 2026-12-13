/* Regression tests for the optional session note; no live Supabase credentials required. */
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');

// Allow direct testing of real TS storage code without adding a test runner dependency.
require.extensions['.ts'] = function (module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  }).outputText;
  module._compile(compiled, filename);
};

const {
  SESSIONS_KEY, MAX_SESSION_NOTE_LENGTH, loadSessions, saveSessions,
  scopedKey, setStorageScope, withSessionNote, normalizeSessionNote,
} = require('../src/lib/storage.ts');

const map = new Map();
global.window = {
  localStorage: {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, value); },
  },
};

const oldCompleted = Object.freeze({
  id: 'old-legacy-id',
  startedAt: '2026-11-22T10:00:00.000Z',
  endedAt: '2026-11-22T10:01:00.000Z',
  durationMinutes: 1,
  elapsedMs: 60000,
  biome: 'meadow',
  status: 'completed',
  // Older record deliberately lacks note.
});
const freshCompleted = { ...oldCompleted, id: 'new-note-id' };
const freshWithoutNote = { ...oldCompleted, id: 'new-blank-id' };
const aborted = { ...oldCompleted, id: 'aborted', status: 'aborted' };
const sourceLog = () => ({
  version: 1,
  stats: { completed: 3, totalFocusMs: 180000 },
  items: [freshCompleted, freshWithoutNote, oldCompleted, aborted],
});

beforeEach(() => {
  map.clear();
  setStorageScope('test-owner', false);
});

test('New completed session with a note survives a page reload without changing stats', () => {
  assert.ok(saveSessions(sourceLog()));
  const saved = withSessionNote(loadSessions(), freshCompleted.id, '  Готов конспект, 3 задачи  ');
  assert.equal(saved.stats.completed, 3);
  assert.equal(saved.stats.totalFocusMs, 180000);
  assert.ok(saveSessions(saved));
  // A new call to loadSessions simulates loading state after F5.
  const restored = loadSessions();
  assert.equal(restored.items.find((i) => i.id === freshCompleted.id).note, 'Готов конспект, 3 задачи');
  assert.deepEqual(restored.stats, sourceLog().stats);
});

test('New completed session without a note is stored and reloaded without errors', () => {
  const saved = withSessionNote(sourceLog(), freshWithoutNote.id, '  ');
  assert.ok(saveSessions(saved));
  assert.equal(loadSessions().items.find((i) => i.id === freshWithoutNote.id).note, null);
  assert.deepEqual(loadSessions().stats, sourceLog().stats);
});

test('Old session without note still parses, can receive note and stays intact', () => {
  assert.ok(saveSessions(sourceLog()));
  assert.equal(loadSessions().items.find((i) => i.id === oldCompleted.id).note, null);
  const updated = withSessionNote(loadSessions(), oldCompleted.id, 'Повторила теорию');
  assert.ok(saveSessions(updated));
  assert.equal(loadSessions().items.find((i) => i.id === oldCompleted.id).note, 'Повторила теорию');
  assert.equal(loadSessions().items.length, 4);
});

test('Null, empty, invalid and long notes are safe, finite and optional', () => {
  assert.equal(normalizeSessionNote(undefined), null);
  assert.equal(normalizeSessionNote(' \n\t '), null);
  assert.equal(normalizeSessionNote(null), null);
  assert.equal(normalizeSessionNote({ html: '<script>' }), null);
  assert.equal(normalizeSessionNote('x'.repeat(1000)).length, MAX_SESSION_NOTE_LENGTH);
  const tooLong = withSessionNote(sourceLog(), freshCompleted.id, 'x'.repeat(300));
  assert.ok(saveSessions(tooLong));
  assert.equal(loadSessions().items[0].note.length, 280);
  const cleared = withSessionNote(loadSessions(), freshCompleted.id, '');
  assert.ok(saveSessions(cleared));
  assert.equal(loadSessions().items[0].note, null);
});

test('Updating note never creates sessions or changes counters; aborted is unchanged', () => {
  const initial = sourceLog();
  assert.equal(withSessionNote(initial, 'missing', 'unrelated'), initial);
  assert.equal(withSessionNote(initial, 'aborted', 'unrelated'), initial);
  const updated = withSessionNote(initial, freshCompleted.id, 'Note');
  assert.deepEqual(updated.stats, initial.stats);
  assert.equal(updated.items.length, initial.items.length);
  assert.deepEqual(updated.items.slice(1), initial.items.slice(1));
});

test('Note containing HTML is handled as text by React and not inserted as markup', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const hostile = '<img src=x onerror=alert(1)> <script>alert(1)</script>';
  const note = withSessionNote(sourceLog(), freshCompleted.id, hostile).items[0].note;
  const html = renderToStaticMarkup(React.createElement('p', {}, note));
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.equal(html.includes('<script>'), false);
  const progress = fs.readFileSync(require('node:path').join(__dirname, '../src/screens/ProgressScreen.tsx'), 'utf8');
  assert.match(progress, /\{s\.note\}/);
  assert.ok(!progress.includes('dangerouslySetInnerHTML'));
});

test('Session scope remains isolated per user, including notes', () => {
  assert.ok(saveSessions(withSessionNote(sourceLog(), freshCompleted.id, 'Only user A')));
  const scopeA = scopedKey(SESSIONS_KEY);
  setStorageScope('test-owner-B', false);
  assert.equal(loadSessions().items.length, 0);
  assert.ok(saveSessions(sourceLog()));
  setStorageScope('test-owner', false);
  assert.equal(scopedKey(SESSIONS_KEY), scopeA);
  assert.equal(loadSessions().items[0].note, 'Only user A');
});
