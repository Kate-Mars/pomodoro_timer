import { useCallback, useState } from 'react';
import {
  DEFAULT_SESSIONS,
  loadSessions,
  saveSessions,
  withSessionNote,
} from '../lib/storage';
import type { SessionEntry, SessionLog } from '../lib/storage';

export type SessionLogApi = {
  items: SessionEntry[];
  stats: SessionLog['stats'];
  record: (entry: SessionEntry) => void;
  updateNote: (id: string, note: string | null) => void;
  clear: () => void;
};

export function useSessionLog(initial?: SessionLog): SessionLogApi {
  const [log, setLog] = useState<SessionLog>(() => initial ?? loadSessions());

  const record = useCallback((entry: SessionEntry) => {
    setLog((prev) => {
      const items = [entry, ...prev.items].slice(0, 20);
      const stats =
        entry.status === 'completed'
          ? {
              completed: prev.stats.completed + 1,
              totalFocusMs: prev.stats.totalFocusMs + entry.elapsedMs,
            }
          : prev.stats;
      const next: SessionLog = { version: 1, stats, items };
      saveSessions(next);
      return next;
    });
  }, []);

  const updateNote = useCallback((id: string, note: string | null) => {
    setLog((prev) => {
      const next = withSessionNote(prev, id, note);
      if (next === prev) return prev;
      saveSessions(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    const next: SessionLog = {
      version: 1,
      stats: { ...DEFAULT_SESSIONS.stats },
      items: [],
    };
    setLog(next);
    saveSessions(next);
  }, []);

  return { items: log.items, stats: log.stats, record, updateNote, clear };
}
