import {
  breakdownChance,
  repairCost,
  shipCapacity,
  shipCargoTotal,
  type Command,
  type GameState,
  type ShipState,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { ProgressBar } from '../components/Section.tsx';
import {
  formatDuration,
  formatMoney,
  islandName,
  portStatusText,
  shipTypeName,
} from '../format.ts';
import { AutoRepairToggle } from '../panels/ShipPanel.tsx';

function whereabouts(game: GameState, ship: ShipState): string {
  const location = ship.location;
  if (location.kind === 'docked') {
    return `${portStatusText[ship.port.status]} · ${islandName(game, location.islandId)}`;
  }
  return `→ ${islandName(game, location.toIslandId)} · Ankunft in ${formatDuration(
    location.totalTicks - location.elapsedTicks,
  )}`;
}

function ShipRow({ game, ship, onOpen }: { game: GameState; ship: ShipState; onOpen: () => void }) {
  const capacity = shipCapacity(definitions, ship);
  const cargo = shipCargoTotal(ship);
  const route = ship.routeId ? game.routes[ship.routeId]?.name : undefined;
  const totals = game.finances.ships[ship.id] ?? { income: 0, expenses: 0 };
  const result = totals.income - totals.expenses;
  const cost = repairCost(definitions, ship);
  const risky = breakdownChance(ship.condition) > 0;
  const docked = ship.location.kind === 'docked';

  return (
    <li className="space-y-2 rounded-xl bg-sea-950/60 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <button
          type="button"
          onClick={onOpen}
          className="truncate text-left font-semibold underline decoration-white/20 underline-offset-4 hover:decoration-white/60"
        >
          {ship.name}
        </button>
        <span
          className={`shrink-0 text-xs tabular-nums ${result < 0 ? 'text-red-400' : 'text-sand-200/60'}`}
          title="Betriebsergebnis seit Kauf"
        >
          {result >= 0 ? '+' : ''}
          {formatMoney(result)}
        </span>
      </div>
      <div className="text-xs text-sand-200/60">
        {shipTypeName(ship.type)} · {route ?? 'ohne Route'}
        <br />
        {whereabouts(game, ship)}
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-sand-200/60">Zustand</span>
            <span className={`tabular-nums ${risky ? 'font-semibold text-red-400' : ''}`}>
              {ship.condition} %
            </span>
          </div>
          <ProgressBar value={ship.condition / 100} />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-sand-200/60">Ladung</span>
            <span className="tabular-nums">
              {cargo} / {capacity}
            </span>
          </div>
          <ProgressBar value={capacity ? cargo / capacity : 0} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AutoRepairToggle ship={ship} compact />
        <Button
          className="min-h-8 text-xs"
          disabled={cost === 0 || !docked || game.money < cost}
          title={docked ? undefined : 'Nur im Hafen möglich'}
          onClick={() => sendCommands([{ type: 'repairShip', shipId: ship.id }])}
        >
          Reparieren{cost > 0 ? ` (${formatMoney(cost)})` : ''}
        </Button>
      </div>
    </li>
  );
}

/** All ships at a glance: position, condition, cargo, result; repairs and auto-repair. */
export function FleetDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const ships = Object.values(game.ships).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const allAuto = ships.length > 0 && ships.every((s) => s.autoRepair);
  const repairable = ships.filter(
    (s) => s.location.kind === 'docked' && repairCost(definitions, s) > 0,
  );
  const repairAllCost = repairable.reduce((sum, s) => sum + repairCost(definitions, s), 0);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Flotte"
      description={`${ships.length} ${ships.length === 1 ? 'Schiff' : 'Schiffe'}`}
    >
      <div className="space-y-4">
        {ships.length > 1 ? (
          <div className="flex flex-wrap gap-2">
            <Button
              className="text-xs"
              onClick={() =>
                sendCommands(
                  ships.map((s): Command => ({
                    type: 'setAutoRepair',
                    shipId: s.id,
                    enabled: !allAuto,
                  })),
                )
              }
            >
              Auto-Reparatur für alle {allAuto ? 'aus' : 'an'}
            </Button>
            <Button
              className="text-xs"
              disabled={repairable.length === 0 || game.money < repairAllCost}
              onClick={() =>
                sendCommands(repairable.map((s): Command => ({ type: 'repairShip', shipId: s.id })))
              }
            >
              Alle im Hafen reparieren
              {repairAllCost > 0 ? ` (${formatMoney(repairAllCost)})` : ''}
            </Button>
          </div>
        ) : null}
        {ships.length === 0 ? (
          <p className="text-sm text-sand-200/60">
            Noch keine Schiffe. Kaufe eins in der Werft (⚓ unten rechts).
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {ships.map((ship) => (
              <ShipRow
                key={ship.id}
                game={game}
                ship={ship}
                onOpen={() => {
                  select({ kind: 'ship', id: ship.id });
                  onOpenChange(false);
                }}
              />
            ))}
          </ul>
        )}
        <p className="text-xs text-sand-200/60">
          Auto-Reparatur setzt ein Schiff in jedem Hafen wieder auf 100 %, sobald das Geld reicht.
          Die Kosten sind dieselben wie von Hand, nur vergisst du es nicht.
        </p>
      </div>
    </Modal>
  );
}
