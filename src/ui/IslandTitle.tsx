import { useState } from 'react';
import { MAX_ISLAND_NAME_LENGTH, type IslandState } from '../core/index.ts';
import { sendCommands } from '../state/session.ts';
import { Button } from './components/Button.tsx';

/** Island name in the detail panel; ✎ turns it into a text field to rename the island. */
export function IslandTitle({ island }: { island: IslandState }) {
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null) {
    return (
      <div className="flex min-w-0 items-center gap-1">
        <h2 className="truncate text-lg font-semibold">{island.name}</h2>
        <Button
          variant="ghost"
          className="min-h-7 px-2 text-sm"
          onClick={() => setDraft(island.name)}
          aria-label={`${island.name} umbenennen`}
          title="Umbenennen"
        >
          ✎
        </Button>
      </div>
    );
  }

  const save = () => {
    const name = draft.trim();
    if (name && name !== island.name) {
      sendCommands([{ type: 'renameIsland', islandId: island.id, name }]);
    }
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
        aria-label="Neuer Inselname"
        className="min-w-0 flex-1 rounded-lg bg-sea-950 px-2 py-1 text-base font-semibold"
        value={draft}
        maxLength={MAX_ISLAND_NAME_LENGTH}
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
