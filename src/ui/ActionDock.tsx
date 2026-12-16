import { breakdownChance } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { Button } from './components/Button.tsx';

const iconButton =
  'relative size-14 rounded-2xl! p-0! shadow-lg disabled:opacity-70! disabled:grayscale disabled:bg-sea-900!';
const icon = 'text-3xl leading-none';

/** Bottom-right corner of the map: build on the selected island, shipyard, routes and fleet. */
export function ActionDock({
  onOpenBuild,
  onOpenShipyard,
  onOpenRoutes,
  onOpenFleet,
}: {
  onOpenBuild: () => void;
  onOpenShipyard: () => void;
  onOpenRoutes: () => void;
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
  const buildLabel = canBuild
    ? `Bauen auf ${island.name}`
    : island
      ? 'Bauen: Die Insel ist noch nicht erschlossen'
      : 'Bauen: Wähle zuerst eine Insel aus';
  const home = game.islands[game.world.homeIslandId];
  const shipyardLabel = home ? `Werft (neue Schiffe laufen in ${home.name} vom Stapel)` : 'Werft';
  const idle = Object.values(game.ships).filter((s) => s.routeId === null).length;
  const routesLabel =
    idle > 0 ? `Routen (${idle} ${idle === 1 ? 'Schiff' : 'Schiffe'} ohne Route)` : 'Routen';
  const fleetLabel =
    needsRepair > 0 ? `Flotte (${needsRepair} Schiffe mit erhöhtem Pannenrisiko)` : 'Flotte';

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2 [@media(max-height:560px)]:flex-row">
      <Button
        className={iconButton}
        disabled={!canBuild}
        onClick={onOpenBuild}
        aria-label={buildLabel}
        title={buildLabel}
      >
        <span className={icon} aria-hidden>
          🔨
        </span>
      </Button>
      <Button
        className={iconButton}
        onClick={onOpenShipyard}
        aria-label={shipyardLabel}
        title={shipyardLabel}
      >
        <span className={icon} aria-hidden>
          ⚓
        </span>
      </Button>
      <Button
        className={iconButton}
        onClick={onOpenRoutes}
        aria-label={routesLabel}
        title={routesLabel}
      >
        <span className={icon} aria-hidden>
          🧭
        </span>
        {idle > 0 ? (
          <span
            className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-sun-400 px-1.5 text-xs leading-5 font-semibold text-sea-950"
            aria-hidden
          >
            {idle}
          </span>
        ) : null}
      </Button>
      <Button
        className={iconButton}
        onClick={onOpenFleet}
        aria-label={fleetLabel}
        title={fleetLabel}
      >
        <span className={icon} aria-hidden>
          ⛵
        </span>
        {needsRepair > 0 ? (
          <span
            className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-red-700 px-1.5 text-xs leading-5 font-semibold text-white"
            aria-hidden
          >
            {needsRepair}
          </span>
        ) : null}
      </Button>
    </div>
  );
}
