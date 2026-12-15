import { useGameStore } from '../state/store.ts';
import { labelElements } from './labels.ts';

const weatherIcon = { calm: '☀️', windy: '💨', storm: '⛈️' } as const;

function Label({ id }: { id: string }) {
  const text = useGameStore((s) => {
    const island = s.game?.islands[id];
    return island
      ? `${island.unlocked ? '' : '🔒 '}${island.name} ${weatherIcon[island.weather.current]}`
      : '';
  });
  const selected = useGameStore((s) => s.selection?.kind === 'island' && s.selection.id === id);
  return (
    <div
      ref={(element) => {
        if (element) labelElements.set(id, element);
        else labelElements.delete(id);
      }}
      className={`pointer-events-none absolute top-0 left-0 rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap shadow ${
        selected ? 'bg-sun-400 text-sea-950' : 'bg-sea-950/75 text-sand-200'
      }`}
    >
      {text}
    </div>
  );
}

/** DOM labels positioned by the 3D view's label projector. */
export function IslandLabels() {
  const ids = useGameStore((s) =>
    Object.keys(s.game?.islands ?? {})
      .sort()
      .join(','),
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {ids
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Label key={id} id={id} />
        ))}
    </div>
  );
}
