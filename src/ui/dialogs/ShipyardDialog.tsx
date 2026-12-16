import type { GameState, ShipDef } from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { focusIsland, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { formatMoney, islandName } from '../format.ts';

/** "Küstenmotorschiff 2", counting up until no ship has that name yet. */
function newShipName(game: GameState, def: ShipDef): string {
  const taken = new Set(Object.values(game.ships).map((s) => s.name.toLocaleLowerCase('de')));
  for (let n = 1; ; n++) {
    const name = `${def.name} ${n}`;
    if (!taken.has(name.toLocaleLowerCase('de'))) return name;
  }
}

/** Buys ships; every new ship is launched at the main island. */
export function ShipyardDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const home = game.islands[game.world.homeIslandId];
  const portLevel = home?.portLevel ?? 0;
  const owned = (type: string) => Object.values(game.ships).filter((s) => s.type === type).length;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Werft"
      description="Neue Schiffe laufen an der Hauptinsel vom Stapel."
    >
      <div className="space-y-4">
        <p className="text-sm">
          Hauptinsel:{' '}
          <button
            type="button"
            className="font-semibold underline decoration-white/20 underline-offset-4 hover:decoration-white/60"
            onClick={() => {
              focusIsland(game.world.homeIslandId);
              onOpenChange(false);
            }}
          >
            {islandName(game, game.world.homeIslandId)}
          </button>
          <span className="text-sand-200/60">
            {' '}
            · Hafen: {definitions.ports[portLevel]?.name ?? '–'}
          </span>
        </p>
        <ul className="space-y-2">
          {Object.values(definitions.ships).map((def) => {
            const needsPort = (def.requiresPortLevel ?? 0) > portLevel;
            const count = owned(def.id);
            return (
              <li
                key={def.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-sea-950/60 p-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium">
                    {def.name}
                    {count > 0 ? (
                      <span className="ml-2 text-xs font-normal text-sand-200/60">
                        {count} in der Flotte
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-sand-200/60">
                    {def.capacity} Einheiten · {def.speedPerDay} sm/Tag · Unterhalt{' '}
                    {formatMoney(def.upkeepPerDay)}/Tag
                    {def.reefer ? ' · Kühlräume' : ''}
                    {def.ownGearUnitsPerHour
                      ? ` · eigene Kräne (${def.ownGearUnitsPerHour}/h)`
                      : ''}
                  </div>
                  {def.description ? (
                    <div className="text-xs text-sand-200/50">{def.description}</div>
                  ) : null}
                  {needsPort ? (
                    <div className="text-xs text-sun-400">
                      Braucht an der Hauptinsel:{' '}
                      {definitions.ports[def.requiresPortLevel ?? 0]?.name}
                    </div>
                  ) : null}
                </div>
                <Button
                  variant="primary"
                  className="shrink-0"
                  disabled={needsPort || game.money < def.cost}
                  onClick={() =>
                    sendCommands([
                      { type: 'buyShip', shipType: def.id, name: newShipName(game, def) },
                    ])
                  }
                >
                  {formatMoney(def.cost)}
                </Button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-sand-200/60">
          Umbenennen kannst du ein Schiff mit dem Stift neben seinem Namen.
        </p>
      </div>
    </Modal>
  );
}
