import { breakdownChance } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { Button } from './components/Button.tsx';

/** Bottom-right corner of the map: building on the selected island and the fleet overview. */
export function ActionDock({
  onOpenBuild,
  onOpenFleet,
}: {
  onOpenBuild: () => void;
  onOpenFleet: () => void;
}) {
  const game = useGameStore((s) => s.game);
  const selection = useGameStore((s) => s.selection);
  if (!game) return null;
  const island = selection?.kind === 'island' ? game.islands[selection.id] : undefined;
  const canBuild = island?.unlocked === true;
  const needsRepair = Object.values(game.ships).filter(
    (s) => breakdownChance(s.condition) > 0,
  ).length;

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <Button
        className="max-w-[11rem] shadow-lg"
        disabled={!canBuild}
        onClick={onOpenBuild}
        title={
          canBuild
            ? undefined
            : island
              ? 'Die Insel ist noch nicht erschlossen'
              : 'Wähle zuerst eine Insel aus'
        }
      >
        <span aria-hidden>🔨</span>
        <span className="truncate">{canBuild ? `Bauen auf ${island.name}` : 'Bauen'}</span>
      </Button>
      <Button className="shadow-lg" onClick={onOpenFleet}>
        <span aria-hidden>⛵</span> Flotte
        {needsRepair > 0 ? (
          <span
            className="ml-1 rounded-full bg-red-700 px-1.5 text-xs text-white"
            title={`${needsRepair} Schiffe mit erhöhtem Pannenrisiko`}
          >
            {needsRepair}
          </span>
        ) : null}
      </Button>
    </div>
  );
}
