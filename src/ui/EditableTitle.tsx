import { useState } from 'react';
import { MAX_NAME_LENGTH } from '../core/index.ts';
import { Button } from './components/Button.tsx';

/** Name in the detail panel; ✎ turns it into a text field to rename the island or ship. */
export function EditableTitle({
  name,
  inputLabel,
  onRename,
}: {
  name: string;
  /** Accessible label of the text field, e.g. "Neuer Inselname". */
  inputLabel: string;
  onRename: (name: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null) {
    return (
      <div className="flex min-w-0 items-center gap-1">
        <h2 className="truncate text-lg font-semibold">{name}</h2>
        <Button
          variant="ghost"
          className="min-h-7 px-2 text-sm"
          onClick={() => setDraft(name)}
          aria-label={`${name} umbenennen`}
          title="Umbenennen"
        >
          ✎
        </Button>
      </div>
    );
  }

  const save = () => {
    const next = draft.trim();
    if (next && next !== name) onRename(next);
    setDraft(null);
  };
  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        autoFocus
        aria-label={inputLabel}
        className="min-w-0 flex-1 rounded-lg bg-sea-950 px-2 py-1 text-base font-semibold"
        value={draft}
        maxLength={MAX_NAME_LENGTH}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            setDraft(null);
          }
        }}
      />
      <Button variant="primary" type="submit" className="min-h-8 px-3 text-sm">
        OK
      </Button>
    </form>
  );
}
