import { weatherAt } from '../core/index.ts';
import { isDiscovered } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { depositIcons } from './deposits.ts';
import { labelElements } from './labels.ts';

const weatherIcon = { calm: '☀️', windy: '💨', storm: '⛈️' } as const;

function Label({ id }: { id: string }) {
  const island = useGameStore((s) => s.game?.islands[id]);
  const home = useGameStore((s) => s.game?.world.homeIslandId === id);
  const weather = useGameStore((s) => {
    const i = s.game?.islands[id];
    return s.game && i ? weatherAt(s.game, i) : 'calm';
  });
  const selected = useGameStore((s) => s.selection?.kind === 'island' && s.selection.id === id);
  const deposits = island ? depositIcons(island.deposits) : '';
  return (
    <div
      ref={(element) => {
        if (element) labelElements.set(id, element);
        else labelElements.delete(id);
      }}
      className={`pointer-events-none absolute top-0 left-0 flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap shadow ${
        selected ? 'bg-sun-400 text-sea-950' : 'bg-sea-950/75 text-sand-200'
      }`}
    >
      {island ? (
        <>
          <span>
            {home ? '⚓ ' : ''}
            {island.unlocked ? '' : '🔒 '}
            {island.name}
          </span>
          {deposits ? (
            <span
              className={`rounded px-1 text-base leading-tight tracking-wide ${selected ? 'bg-sea-950/20' : 'bg-sun-400/25'}`}
            >
              {deposits}
            </span>
          ) : null}
          <span>{weatherIcon[weather]}</span>
        </>
      ) : null}
    </div>
  );
}

/** DOM labels positioned by the 3D view's label projector. */
export function IslandLabels() {
  const ids = useGameStore((s) => {
    const game = s.game;
    if (!game) return '';
    return Object.values(game.islands)
      .filter((i) => isDiscovered(game, i))
      .map((i) => i.id)
      .sort()
      .join(',');
  });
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
