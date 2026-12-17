import {
  breakdownChance,
  repairCost,
  shipCapacity,
  shipCargoTotal,
  type Command,
  type GameState,
  type PortStatus,
  type ShipState,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Chip, Tile } from '../components/Cards.tsx';
import { card, muted } from '../components/cardStyles.ts';
import { Modal } from '../components/Modal.tsx';
import { ProgressBar } from '../components/Section.tsx';
import { formatDuration, formatMoney, islandName, shipTypeName } from '../format.ts';
import { shipIcon } from '../icons.ts';
import { AutoRepairToggle } from '../panels/ShipPanel.tsx';

const PORT_ICONS: Record<PortStatus, string> = {
  idle: '⚓',
  queued: '⏳',
  berthed: '🏗️',
  stormbound: '⛈️',
  icebound: '🧊',
};

function Whereabouts({ game, ship }: { game: GameState; ship: ShipState }) {
  const location = ship.location;
  if (location.kind === 'docked') {
    return (
      <span className="flex items-center gap-1.5">
        <span aria-hidden>{PORT_ICONS[ship.port.status]}</span>
        {islandName(game, location.islandId)}
      </span>
    );
  }
  if (location.kind === 'anchored') {
    return (
      <span className="flex items-center gap-1.5">
        <span aria-hidden>⚓</span>Vor Anker auf See
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden>🌊</span>→{' '}
      {location.toIslandId ? islandName(game, location.toIslandId) : 'offene See'}
      <span className="text-sand-200/50">
        · ⏱ {formatDuration(location.totalTicks - location.elapsedTicks)}
      </span>
    </span>
  );
}

function ShipCard({
  game,
  ship,
  onOpen,
}: {
  game: GameState;
  ship: ShipState;
  onOpen: () => void;
}) {
  const capacity = shipCapacity(definitions, ship);
  const cargo = shipCargoTotal(ship);
  const route = ship.routeId ? game.routes[ship.routeId]?.name : undefined;
  const totals = game.finances.ships[ship.id] ?? { income: 0, expenses: 0 };
  const result = totals.income - totals.expenses;
  const cost = repairCost(game, definitions, ship);
  const risky = breakdownChance(ship.condition) > 0;
  const docked = ship.location.kind === 'docked';

  return (
    <li className={`${card} space-y-2.5`}>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`${ship.name} öffnen`}
          className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-2xl transition-colors hover:bg-sea-700 focus-visible:outline-2 focus-visible:outline-sun-400"
        >
          {shipIcon(ship.type)}
        </button>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpen}
            className="block max-w-full truncate text-left font-semibold hover:underline"
          >
            {ship.name}
          </button>
          <div className={`truncate ${muted}`}>{shipTypeName(ship.type)}</div>
        </div>
        <span
          className={`shrink-0 text-xs font-semibold tabular-nums ${result < 0 ? 'text-sun-400' : 'text-emerald-300'}`}
          title="Betriebsergebnis seit Kauf"
        >
          {result >= 0 ? '+' : '−'}
          {formatMoney(Math.abs(result))}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {route ? <Chip>🧭 {route}</Chip> : <Chip tone="sun">🧭 Ohne Route</Chip>}
        <span className="text-sand-200/80">
          <Whereabouts game={game} ship={ship} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-sand-200/60">🛠️ Zustand</span>
            <span className={`tabular-nums ${risky ? 'font-semibold text-sun-400' : ''}`}>
              {ship.condition} %
            </span>
          </div>
          <ProgressBar value={ship.condition / 100} />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-sand-200/60">📦 Ladung</span>
            <span className="tabular-nums">
              {cargo} / {capacity}
            </span>
          </div>
          <ProgressBar value={capacity ? cargo / capacity : 0} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2">
        <AutoRepairToggle ship={ship} compact />
        <Button
          className="min-h-8 text-xs"
          disabled={cost === 0 || !docked || game.money < cost}
          title={docked ? undefined : 'Nur im Hafen möglich'}
          onClick={() => sendCommands([{ type: 'repairShip', shipId: ship.id }])}
        >
          🔧 {cost > 0 ? formatMoney(cost) : 'Intakt'}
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
    (s) => s.location.kind === 'docked' && repairCost(game, definitions, s) > 0,
  );
  const repairAllCost = repairable.reduce((sum, s) => sum + repairCost(game, definitions, s), 0);
  const atSea = ships.filter((s) => s.location.kind !== 'docked').length;
  const idle = ships.filter((s) => s.routeId === null).length;
  const risky = ships.filter((s) => breakdownChance(s.condition) > 0).length;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="🚢 Flotte"
      description={`${ships.length} ${ships.length === 1 ? 'Schiff' : 'Schiffe'} auf einen Blick`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile icon="🚢" label="Schiffe" value={ships.length} />
          <Tile icon="🌊" label="Auf See" value={atSea} />
          <Tile icon="🧭" label="Ohne Route" value={idle} tone={idle > 0 ? 'warn' : undefined} />
          <Tile icon="⚠️" label="Pannengefahr" value={risky} tone={risky > 0 ? 'warn' : 'good'} />
        </div>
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
              🔧 Auto-Reparatur für alle {allAuto ? 'aus' : 'an'}
            </Button>
            <Button
              className="text-xs"
              disabled={repairable.length === 0 || game.money < repairAllCost}
              onClick={() =>
                sendCommands(repairable.map((s): Command => ({ type: 'repairShip', shipId: s.id })))
              }
            >
              🛠️ Alle im Hafen reparieren
              {repairAllCost > 0 ? ` (${formatMoney(repairAllCost)})` : ''}
            </Button>
          </div>
        ) : null}
        {ships.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 p-6 text-center">
            <div className="text-4xl" aria-hidden>
              ⚓
            </div>
            <p className="mt-2 text-sm text-sand-200/70">
              Noch keine Schiffe. Kaufe eins in der Werft (⚓ unten rechts).
            </p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {ships.map((ship) => (
              <ShipCard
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
        <p className={muted}>
          ℹ️ Auto-Reparatur setzt ein Schiff in jedem Hafen wieder auf 100 %, sobald das Geld
          reicht. Die Kosten sind dieselben wie von Hand, nur vergisst du es nicht.
        </p>
      </div>
    </Modal>
  );
}
