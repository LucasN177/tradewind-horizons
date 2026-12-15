import { shipCapacity, shipCargoTotal, type GameState, type ShipState } from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { Button } from '../components/Button.tsx';
import { ProgressBar, Section } from '../components/Section.tsx';
import { formatDuration, goodName, islandName, shipTypeName } from '../format.ts';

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
        {ship.waitedTicks > 0
          ? ` · wartet auf volle Ladung (${formatDuration(ship.waitedTicks)})`
          : ''}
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

export function ShipPanel({ game, ship }: { game: GameState; ship: ShipState }) {
  const capacity = shipCapacity(definitions, ship);
  const cargo = Object.entries(ship.cargo);
  return (
    <div className="space-y-5">
      <div className="text-sm text-sand-200/60">{shipTypeName(ship.type)}</div>
      <Section title="Position">
        <Location game={game} ship={ship} />
      </Section>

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
          <p className="text-xs text-sand-200/60">Lege zuerst unter „Routen" eine Route an.</p>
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
    </div>
  );
}
