import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { MAX_SESSION_NOTE_LENGTH, normalizeSessionNote } from '@/lib/storage';

/** Shown only on the completed timer, never blocks finishing a session. */
export function SessionNoteForm({
  savedNote, onSave,
}: {
  savedNote: string | null;
  onSave: (note: string) => void;
}) {
  const [draft, setDraft] = useState(savedNote ?? '');
  const [submitted, setSubmitted] = useState<string | null | undefined>(undefined);
  const clean = normalizeSessionNote(draft);
  const unchanged = clean === savedNote;
  const confirmed = submitted !== undefined && submitted === savedNote;

  return (
    <div className="mt-3 grid gap-2 rounded-md border border-border/70 bg-background/65 p-3">
      <label htmlFor="completed-session-note" className="text-sm font-semibold">
        Что удалось сделать? <span className="font-normal text-muted-foreground">(необязательно)</span>
      </label>
      <textarea
        id="completed-session-note"
        rows={2}
        maxLength={MAX_SESSION_NOTE_LENGTH}
        value={draft}
        onChange={(event) => { setDraft(event.target.value); setSubmitted(undefined); }}
        placeholder="Например, закончила конспект и разобрала задачи"
        className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs tabular-nums text-muted-foreground">
          {draft.length}/{MAX_SESSION_NOTE_LENGTH} · можно оставить пустым
        </span>
        <Button
          type="button" size="sm" variant="secondary" disabled={unchanged}
          onClick={() => { onSave(draft); setSubmitted(clean); }}
        >
          {savedNote ? 'Обновить заметку' : 'Сохранить заметку'}
        </Button>
      </div>
      {confirmed && <p role="status" className="text-xs text-primary">Заметка сохранена и доступна в журнале.</p>}
      {submitted !== undefined && !confirmed && <p role="status" className="text-xs text-muted-foreground">Ожидаем подтверждения сохранения…</p>}
    </div>
  );
}
