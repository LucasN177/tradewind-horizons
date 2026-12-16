import {
  breakdownChance,
  repairCost,
  shipCapacity,
  shipCargoTotal,
  shipResaleValue,
  type GameState,
  type ShipState,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { Button } from '../components/Button.tsx';
import { ProgressBar, Section } from '../components/Section.tsx';
import {
  formatDuration,
  formatMoney,
  goodName,
  islandName,
  portStatusText,
  shipTypeName,
} from '../format.ts';

function Location({ game, ship }: { game: GameState; ship: ShipState }) {
  const location = ship.location;
  if (location.kind === 'docked') {
    return (
      <div className="text-sm">
        Liegt in{' '}
        <button
          type="button"
          className="underline"
          onClick={() => select({ kind: 'island', id: location.islandId })}
        >
          {islandName(game, location.islandId)}
        </button>
        <div className="text-xs text-sand-200/60">
          {portStatusText[ship.port.status]}
          {ship.port.status === 'berthed' && ship.port.handlingTicks > 0
            ? ` · noch ${formatDuration(ship.port.handlingTicks)}`
            : ''}
          {ship.waitedTicks > 0
            ? ` · wartet auf volle Ladung (${formatDuration(ship.waitedTicks)})`
            : ''}
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-1 text-sm">
      <div>
        Unterwegs von {islandName(game, location.fromIslandId)} nach{' '}
        {islandName(game, location.toIslandId)}
      </div>
      <ProgressBar value={location.elapsedTicks / location.totalTicks} />
      <div className="text-xs text-sand-200/60">
        Ankunft in {formatDuration(location.totalTicks - location.elapsedTicks)}
      </div>
    </div>
  );
}

/** Checkbox for the ship's auto-repair; shared by the ship panel and the fleet overview. */
export function AutoRepairToggle({
  ship,
  compact = false,
}: {
  ship: ShipState;
  compact?: boolean;
}) {
  return (
    <label
      className="flex items-center gap-2 text-sm"
      title="Repariert das Schiff in jedem Hafen, sobald das Geld reicht"
    >
      <input
        type="checkbox"
        className="accent-sun-400"
        checked={ship.autoRepair}
        onChange={(e) =>
          sendCommands([{ type: 'setAutoRepair', shipId: ship.id, enabled: e.target.checked }])
        }
        aria-label={compact ? `Auto-Reparatur für ${ship.name}` : undefined}
      />
      {compact ? 'Auto-Reparatur' : 'Automatisch im Hafen reparieren'}
    </label>
  );
}

function Condition({ ship }: { ship: ShipState }) {
  const def = definitions.ships[ship.type];
  const missing = 100 - ship.condition;
  const cost = repairCost(definitions, ship);
  const risk = breakdownChance(ship.condition);
  return (
    <Section
      title="Zustand"
      aside={<span className="text-xs text-sand-200/60">{ship.condition} %</span>}
    >
      <ProgressBar value={ship.condition / 100} />
      <p className="text-xs text-sand-200/60">
        {risk > 0 ? `Pannenrisiko pro Fahrt: ${risk} %` : 'Kein erhöhtes Pannenrisiko.'}
        {def ? ` · Verschleiß ca. ${def.wearPerDay} % pro Seetag` : ''}
      </p>
      <Button
        disabled={missing === 0 || ship.location.kind !== 'docked'}
        onClick={() => sendCommands([{ type: 'repairShip', shipId: ship.id }])}
      >
        Reparieren{missing > 0 ? ` (${formatMoney(cost)})` : ''}
      </Button>
      <AutoRepairToggle ship={ship} />
    </Section>
  );
}

/** Selling: only in port; the cargo goes into the island's storage. */
function Sell({ game, ship }: { game: GameState; ship: ShipState }) {
  const def = definitions.ships[ship.type];
  if (!def) return null;
  const price = shipResaleValue(def.cost, ship.condition);
  const docked = ship.location.kind === 'docked';
  const cargo = shipCargoTotal(ship);
  const where = ship.location.kind === 'docked' ? islandName(game, ship.location.islandId) : '';
  return (
    <Section title="Verkaufen">
      <p className="text-xs text-sand-200/60">
        {docked
          ? `Ein Händler zahlt ${formatMoney(price)} (je nach Zustand 20–50 % des Neupreises).${cargo > 0 ? ` Die Ladung kommt ins Lager von ${where}, soweit Platz ist.` : ''}`
          : 'Verkaufen geht nur im Hafen.'}
      </p>
      <Button
        variant="danger"
        disabled={!docked}
        onClick={() => {
          if (!confirm(`„${ship.name}" für ${formatMoney(price)} verkaufen?`)) return;
          sendCommands([{ type: 'sellShip', shipId: ship.id }]);
          select(null);
        }}
      >
        Verkaufen für {formatMoney(price)}
      </Button>
    </Section>
  );
}

export function ShipPanel({ game, ship }: { game: GameState; ship: ShipState }) {
  const capacity = shipCapacity(definitions, ship);
  const cargo = Object.entries(ship.cargo);
  return (
    <div className="space-y-5">
      <div className="text-sm text-sand-200/60">{shipTypeName(ship.type)}</div>
      <Section title="Position">
        <Location game={game} ship={ship} />
      </Section>

      <Condition ship={ship} />

      <Section
        title="Ladung"
        aside={
          <span className="text-xs text-sand-200/60">
            {shipCargoTotal(ship)} / {capacity}
          </span>
        }
      >
        <ProgressBar value={capacity ? shipCargoTotal(ship) / capacity : 0} />
        {cargo.length === 0 ? (
          <p className="text-sm text-sand-200/60">Leer.</p>
        ) : (
          <ul className="text-sm">
            {cargo.map(([good, amount]) => (
              <li key={good} className="flex justify-between">
                <span>{goodName(good)}</span>
                <span className="tabular-nums">{amount}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Route">
        <select
          className="w-full rounded-lg bg-sea-950 px-2 py-2 text-sm"
          value={ship.routeId ?? ''}
          onChange={(e) =>
            sendCommands([
              { type: 'assignRoute', shipId: ship.id, routeId: e.target.value || null },
            ])
          }
        >
          <option value="">Keine Route (bleibt liegen)</option>
          {Object.values(game.routes).map((route) => (
            <option key={route.id} value={route.id}>
              {route.name}
            </option>
          ))}
        </select>
        {Object.keys(game.routes).length === 0 ? (
          <p className="text-xs text-sand-200/60">
            Lege zuerst unter den Routen (🧭 unten rechts) eine Route an.
          </p>
        ) : null}
        {ship.routeId ? (
          <Button
            variant="ghost"
            className="text-xs"
            onClick={() => sendCommands([{ type: 'assignRoute', shipId: ship.id, routeId: null }])}
          >
            Route entfernen
          </Button>
        ) : null}
      </Section>

      <Sell game={game} ship={ship} />
    </div>
  );
}
