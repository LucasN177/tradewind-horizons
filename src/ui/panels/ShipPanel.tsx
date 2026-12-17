import {
  PATROL_RADIUS,
  piratesActive,
  raidChancePermille,
  SECURITY_TEAM_RISK_PERCENT,
  SECURITY_TEAM_UPKEEP,
  shipNearbyIsland,
  iceActive,
  FIND_RADIUS,
  findsActive,
  fogActive,
  salvageHoursLeft,
  SHIP_SIGHT,
  mapScale,
  sightOf,
  icyIslands,
  breakdownChance,
  hasDryDock,
  hasShipyard,
  overhaulCost,
  SHIPYARD_REPAIR_DISCOUNT_PERCENT,
  TICKS_PER_DAY,
  HAVARIE_CONDITION,
  havariesActive,
  RESCUE_FEE,
  rescueHoursLeft,
  slowedBy,
  effectiveShipDef,
  repairCost,
  shipCapacity,
  shipCargoTotal,
  shipResaleValue,
  type GameState,
  type PortStatus,
  type ShipState,
  type StopActionType,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { Button } from '../components/Button.tsx';
import { Card, CardTitle, Chip, Tile } from '../components/Cards.tsx';
import { muted } from '../components/cardStyles.ts';
import { ProgressBar } from '../components/Section.tsx';
import {
  formatDuration,
  formatMoney,
  formatNumber,
  goodName,
  islandName,
  portStatusText,
  shipTypeName,
} from '../format.ts';
import { actionIcon, goodIcon, shipIcon } from '../icons.ts';
import { Captain, Refits } from './ShipCrew.tsx';
import { Course, Handling } from './ShipControls.tsx';

const PORT_ICONS: Record<PortStatus, string> = {
  idle: '⚓',
  queued: '⏳',
  berthed: '🏗️',
  stormbound: '⛈️',
  icebound: '🧊',
};

const ACTION_TEXT: Record<StopActionType, string> = {
  load: 'laden',
  unload: 'ausladen',
  sell: 'verkaufen',
  deliver: 'liefern',
};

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

/* Research and salvage ships. */

function Exploration({ game, ship }: { game: GameState; ship: ShipState }) {
  const def = definitions.ships[ship.type];
  if (def?.scoutRange && fogActive(game)) {
    const hidden = Object.values(game.islands).filter((i) => i.discovered === false).length;
    return (
      <Card>
        <CardTitle icon="🔭">Forschung</CardTitle>
        <p className={muted}>
          Entdeckt Inseln im Umkreis von {sightOf(game, definitions, ship)} sm, andere Schiffe nur{' '}
          {Math.round(SHIP_SIGHT * mapScale(game.world.generation))} sm. Setze einen Kurs in den
          Nebel auf der Seekarte.{' '}
          {hidden > 0
            ? `Noch ${hidden} ${hidden === 1 ? 'Insel liegt' : 'Inseln liegen'} im Nebel.`
            : 'Alle Inseln sind entdeckt.'}
        </p>
      </Card>
    );
  }
  if (!def?.salvage || !findsActive(game)) return null;
  const at = ship.location.kind === 'anchored' ? ship.location.position : null;
  const wreck = at
    ? (game.world.finds ?? []).find(
        (f) =>
          f.kind === 'wreck' && Math.hypot(f.position.x - at.x, f.position.y - at.y) <= FIND_RADIUS,
      )
    : undefined;
  const wrecks = (game.world.finds ?? []).filter((f) => f.kind === 'wreck').length;
  return (
    <Card>
      <CardTitle icon="🛟">Bergung</CardTitle>
      {wreck ? (
        <p className="text-sm text-emerald-300">
          🛳️ Hebt das Wrack: noch {salvageHoursLeft(wreck)} h
        </p>
      ) : (
        <p className={muted}>
          Setze einen Kurs genau auf ein Wrack (🛳️ auf der Seekarte) und ankere dort; nach einigen
          Stunden bringt es Geld und seltene Ladung.{' '}
          {wrecks > 0
            ? `Gerade ${wrecks === 1 ? 'liegt ein Wrack' : `liegen ${wrecks} Wracks`} auf See.`
            : 'Gerade liegt kein Wrack auf See.'}
        </p>
      )}
    </Card>
  );
}

/* Hazards: fog or hurricane slowing the ship, a havarie, a tug's rescue job. */

function Distress({ game, ship }: { game: GameState; ship: ShipState }) {
  const rescue = rescueHoursLeft(game, ship);
  if (rescue !== null) {
    return (
      <Card className="border-red-400/40">
        <CardTitle icon="🆘">Havariert</CardTitle>
        <p className="text-sm text-red-200">
          Das Schiff treibt manövrierunfähig auf See. Schicke einen Schlepper genau hierher (Kurs
          aufs Meer, ankern), oder die Seenotrettung schleppt es in {rescue} h für{' '}
          {formatMoney(RESCUE_FEE)} zur nächsten Insel.
        </p>
      </Card>
    );
  }
  const slowed = slowedBy(game, definitions, ship);
  const isTug = definitions.ships[ship.type]?.tug === true;
  const disabled = Object.values(game.ships).filter((s) => s.disabledSinceTick !== undefined);
  if (!slowed && !(isTug && disabled.length > 0)) {
    if (!havariesActive(game) || ship.condition >= HAVARIE_CONDITION) return null;
    return (
      <p className="rounded-xl border border-sun-400/40 bg-sun-400/10 px-3 py-2 text-sm text-sun-300">
        ⚠️ Unter {HAVARIE_CONDITION} % Zustand kann das Schiff im Sturm auf See havarieren.
      </p>
    );
  }
  return (
    <Card>
      <CardTitle icon={slowed === 'hurricane' ? '🌀' : slowed === 'fog' ? '🌁' : '🪝'}>
        {slowed ? 'Halbe Kraft' : 'Schlepper gesucht'}
      </CardTitle>
      {slowed ? (
        <p className={muted}>
          {slowed === 'fog'
            ? 'In einer Nebelbank: Ohne Radar geht es nur mit halber Kraft voran.'
            : 'Mitten im Hurrikan: Das Schiff kommt nur mit halber Kraft voran.'}
        </p>
      ) : null}
      {isTug && disabled.length > 0 ? (
        <p className={`${slowed ? 'mt-2 ' : ''}text-sm text-sun-300`}>
          Havariert: {disabled.map((s) => s.name).join(', ')}. Setze einen Kurs genau zum Schiff und
          ankere dort, dann ist es wieder flott.
        </p>
      ) : null}
    </Card>
  );
}

/* Icebreaker: which northern ports it can keep open. */

function Icebreaker({ game, ship }: { game: GameState; ship: ShipState }) {
  if (definitions.ships[ship.type]?.icebreaker !== true || !iceActive(game)) return null;
  const islands = icyIslands(game).filter((i) => i.unlocked);
  const here = ship.location.kind === 'docked' ? ship.location.islandId : null;
  return (
    <Card>
      <CardTitle icon="🧊">Eisbrecher</CardTitle>
      <p className={muted}>
        Liegt der Eisbrecher im Winter an einer Insel im Norden, bleibt ihr Hafen offen. Er selbst
        fährt durchs Eis.
        {islands.length > 0
          ? ` Häfen, die zufrieren: ${islands.map((i) => i.name).join(', ')}.`
          : ' Noch hast du keine Insel im Norden erschlossen.'}
      </p>
      {here && islands.some((i) => i.id === here) ? (
        <p className="mt-2 text-xs text-emerald-300">✅ Hält den Hafen hier offen</p>
      ) : null}
    </Card>
  );
}

/* Pirates: danger here and now, and the security team. */

function Security({ game, ship }: { game: GameState; ship: ShipState }) {
  const def = definitions.ships[ship.type];
  if (!def || !piratesActive(game)) return null;
  if (def.patrol)
    return (
      <Card>
        <CardTitle icon="🚨">Patrouille</CardTitle>
        <p className={muted}>
          Schiffe im Umkreis von {PATROL_RADIUS} sm werden kaum noch überfallen. Fährt das Boot
          durch ein Piratennest, wird es Stunde um Stunde schwächer, bis es verschwindet.
        </p>
      </Card>
    );
  const chance = raidChancePermille(game, definitions, ship);
  return (
    <Card>
      <CardTitle icon="🛡️">Schutz vor Piraten</CardTitle>
      {chance > 0 ? (
        <p className="mb-2 rounded-lg bg-red-700/40 px-2 py-1 text-xs text-red-400">
          ☠️ Im Piratengebiet: {(chance / 10).toLocaleString('de-DE')} % Überfallrisiko pro Stunde
        </p>
      ) : null}
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="accent-sun-400"
          checked={ship.securityTeam === true}
          onChange={(e) =>
            sendCommands([{ type: 'setSecurityTeam', shipId: ship.id, enabled: e.target.checked }])
          }
        />
        Sicherheitsteam an Bord
      </label>
      <p className={`mt-1 ${muted}`}>
        Senkt das Überfallrisiko auf {SECURITY_TEAM_RISK_PERCENT} %, kostet{' '}
        {formatMoney(SECURITY_TEAM_UPKEEP)} am Tag.
      </p>
    </Card>
  );
}

/* Header: what the ship is and what it is doing, at a glance. */

function Header({ game, ship }: { game: GameState; ship: ShipState }) {
  const route = ship.routeId ? game.routes[ship.routeId] : undefined;
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-sea-700/50 text-3xl"
      >
        {shipIcon(ship.type)}
      </span>
      <div className="min-w-0 space-y-1.5">
        <div className="text-sm text-sand-200/80">{shipTypeName(ship.type)}</div>
        <div className="flex flex-wrap gap-1.5">
          {route ? <Chip>🧭 {route.name}</Chip> : <Chip tone="sun">🧭 Ohne Route</Chip>}
          {ship.autoRepair ? <Chip>🔧 Auto-Reparatur</Chip> : null}
          {ship.securityTeam ? <Chip>🛡️ Sicherheitsteam</Chip> : null}
          {breakdownChance(ship.condition) > 0 ? <Chip tone="sun">⚠️ Pannengefahr</Chip> : null}
        </div>
      </div>
    </div>
  );
}

function Stats({ game, ship }: { game: GameState; ship: ShipState }) {
  const def = effectiveShipDef(game, definitions, ship);
  const totals = game.finances.ships[ship.id];
  const result = totals ? totals.income - totals.expenses : 0;
  if (!def) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Tile icon="💨" label="Tempo" value={`${def.speedPerDay} sm/Tag`} />
      <Tile
        icon="💰"
        label="Bilanz bisher"
        value={`${result >= 0 ? '+' : '−'}${formatMoney(Math.abs(result))}`}
        tone={result >= 0 ? 'good' : 'warn'}
      />
      <Tile icon="🧾" label="Unterhalt" value={`${formatMoney(def.upkeepPerDay)}/Tag`} />
      <Tile
        icon="⛽"
        label="Treibstoff auf See"
        value={`≈ ${formatMoney(def.fuelPerDay * game.world.fuelPrice)}/Tag`}
      />
    </div>
  );
}

/* Where the ship is. */

function Position({ game, ship }: { game: GameState; ship: ShipState }) {
  const location = ship.location;
  if (location.kind === 'docked') {
    return (
      <Card>
        <CardTitle icon="📍">
          Liegt in{' '}
          <button
            type="button"
            className="underline decoration-sand-200/40 hover:decoration-sand-100"
            onClick={() => select({ kind: 'island', id: location.islandId })}
          >
            {islandName(game, location.islandId)}
          </button>
        </CardTitle>
        <p className="flex items-center gap-2 text-sm">
          <span aria-hidden className="text-lg">
            {PORT_ICONS[ship.port.status]}
          </span>
          {portStatusText[ship.port.status]}
          {ship.port.status === 'berthed' && ship.port.handlingTicks > 0 ? (
            <span className={muted}>noch {formatDuration(ship.port.handlingTicks)}</span>
          ) : null}
        </p>
        {ship.waitedTicks > 0 ? (
          <p className={`mt-1 ${muted}`}>
            ⏳ Wartet auf volle Ladung ({formatDuration(ship.waitedTicks)})
          </p>
        ) : null}
      </Card>
    );
  }
  if (location.kind === 'anchored') {
    const near = shipNearbyIsland(game, ship);
    return (
      <Card>
        <CardTitle icon="⚓">Vor Anker auf See</CardTitle>
        <p className={muted}>
          {near
            ? `In der Nähe von ${islandName(game, near.id)} – hier kannst du laden und entladen.`
            : 'Kein Hafen in der Nähe. Rechtsklick auf die Karte gibt einen neuen Kurs.'}
        </p>
      </Card>
    );
  }
  const fromName =
    location.kind === 'sailing' ? islandName(game, location.fromIslandId) : '🧭 Kurs von Hand';
  const toName = location.toIslandId ? islandName(game, location.toIslandId) : 'Offene See';
  return (
    <Card>
      <CardTitle
        icon="🌊"
        aside={
          <span className={muted}>
            ⏱ {formatDuration(location.totalTicks - location.elapsedTicks)}
          </span>
        }
      >
        Auf See
      </CardTitle>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate">{fromName}</span>
        <span aria-hidden>{shipIcon(ship.type)}</span>
        <span className="truncate text-right font-semibold">{toName}</span>
      </div>
      <div className="mt-1.5">
        <ProgressBar value={location.elapsedTicks / location.totalTicks} />
      </div>
    </Card>
  );
}

/* Cargo. */

function Cargo({ ship }: { ship: ShipState }) {
  const capacity = shipCapacity(definitions, ship);
  const load = shipCargoTotal(ship);
  const cargo = Object.entries(ship.cargo).filter(([, amount]) => amount > 0);
  return (
    <Card>
      <CardTitle
        icon="📦"
        aside={
          <span className={muted}>
            {load} / {capacity}
          </span>
        }
      >
        Ladung
      </CardTitle>
      <ProgressBar value={capacity ? load / capacity : 0} />
      {cargo.length === 0 ? (
        <p className={`mt-2 ${muted}`}>Laderaum leer.</p>
      ) : (
        <ul className="mt-2 grid grid-cols-2 gap-1.5">
          {cargo.map(([good, amount]) => (
            <li
              key={good}
              className="flex items-center gap-2 rounded-lg bg-sea-900/80 px-2 py-1.5 text-sm"
            >
              <span aria-hidden className="text-lg leading-none">
                {goodIcon(good)}
              </span>
              <span className="min-w-0 flex-1 truncate">{goodName(good)}</span>
              <span className="font-semibold tabular-nums">{formatNumber(amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* Route: choose one and see its stops. */

function Route({ game, ship }: { game: GameState; ship: ShipState }) {
  const route = ship.routeId ? game.routes[ship.routeId] : undefined;
  const routes = Object.values(game.routes);
  return (
    <Card>
      <CardTitle icon="🧭">Route</CardTitle>
      <div className="flex gap-2">
        <select
          className="min-w-0 flex-1 rounded-lg bg-sea-900 px-2 py-2 text-sm"
          aria-label="Route wählen"
          value={ship.routeId ?? ''}
          onChange={(e) =>
            sendCommands([
              { type: 'assignRoute', shipId: ship.id, routeId: e.target.value || null },
            ])
          }
        >
          <option value="">Keine Route (bleibt liegen)</option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        {ship.routeId ? (
          <Button
            variant="ghost"
            className="size-9 min-h-9 p-0!"
            aria-label="Route entfernen"
            title="Route entfernen"
            onClick={() => sendCommands([{ type: 'assignRoute', shipId: ship.id, routeId: null }])}
          >
            <span aria-hidden>✖️</span>
          </Button>
        ) : null}
      </div>
      {routes.length === 0 ? (
        <p className={`mt-2 ${muted}`}>Lege zuerst unter den Routen (🧭 unten rechts) eine an.</p>
      ) : null}
      {route ? (
        <ol className="mt-3 space-y-1">
          {route.stops.map((stop, i) => {
            const next = i === ship.nextStopIndex % route.stops.length;
            return (
              <li
                key={i}
                className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm ${
                  next ? 'bg-sun-400/15' : ''
                }`}
              >
                <span
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    next ? 'bg-sun-400 text-sea-950' : 'bg-white/10'
                  }`}
                >
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className={`block ${next ? 'font-semibold text-sun-400' : ''}`}>
                    {islandName(game, stop.islandId)}
                    {next ? ' · nächster Halt' : ''}
                  </span>
                  <span className="flex flex-wrap gap-x-2 text-xs text-sand-200/60">
                    {stop.actions.map((action, k) => (
                      <span key={k}>
                        {actionIcon(action.type)} {goodIcon(action.good)}{' '}
                        {action.amount === 'all' ? 'alles' : action.amount}{' '}
                        {ACTION_TEXT[action.type]}
                      </span>
                    ))}
                    {stop.waitUntilFull ? <span>⏳ bis voll</span> : null}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}
    </Card>
  );
}

/* Condition and repairs. */

function Condition({ game, ship }: { game: GameState; ship: ShipState }) {
  const def = effectiveShipDef(game, definitions, ship);
  const missing = 100 - ship.condition;
  const cost = repairCost(game, definitions, ship);
  const risk = breakdownChance(ship.condition);
  const here = ship.location.kind === 'docked' ? ship.location.islandId : null;
  const yard = here !== null && hasShipyard(game, definitions, here);
  const dock = here !== null && hasDryDock(game, definitions, here);
  const inDock = ship.overhaulUntilTick !== undefined;
  const fresh =
    ship.overhauledUntilTick !== undefined && ship.overhauledUntilTick > game.tick
      ? Math.ceil((ship.overhauledUntilTick - game.tick) / TICKS_PER_DAY)
      : 0;
  const overhaul = overhaulCost(definitions, ship);
  return (
    <Card>
      <CardTitle
        icon="🛠️"
        aside={
          <span
            className={`text-xs font-semibold ${risk > 0 ? 'text-sun-400' : 'text-sand-200/60'}`}
          >
            {ship.condition} %
          </span>
        }
      >
        Zustand
      </CardTitle>
      <ProgressBar value={ship.condition / 100} />
      <p className={`mt-2 ${muted}`}>
        {risk > 0 ? `⚠️ Pannenrisiko pro Fahrt: ${risk} %` : '✅ Kein erhöhtes Pannenrisiko'}
        {` · Verschleiß ca. ${formatNumber(Math.round(def.wearPerDay * 10) / 10)} % pro Seetag`}
        {fresh > 0 ? ` · ✨ generalüberholt, noch ${fresh} Tage halber Verschleiß` : ''}
        {yard && !inDock ? ` · ⚓ Werft: Reparatur −${SHIPYARD_REPAIR_DISCOUNT_PERCENT} %` : ''}
      </p>
      {inDock ? (
        <p className="mt-2 text-sm text-emerald-300">
          🛠️ Im Trockendock: noch {formatDuration((ship.overhaulUntilTick ?? 0) - game.tick)}
        </p>
      ) : dock ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sea-900/60 p-2">
          <span className="text-xs text-sand-200/70">
            Trockendock: einen Tag liegen, dann 100 % und 30 Tage halber Verschleiß.
          </span>
          <Button
            variant="secondary"
            className="shrink-0"
            disabled={game.money < overhaul}
            onClick={() => sendCommands([{ type: 'overhaulShip', shipId: ship.id }])}
          >
            🛠️ Überholen · {formatMoney(overhaul)}
          </Button>
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <AutoRepairToggle ship={ship} />
        <Button
          variant="primary"
          disabled={missing === 0 || ship.location.kind !== 'docked' || inDock}
          title={ship.location.kind !== 'docked' ? 'Reparieren geht nur im Hafen' : undefined}
          onClick={() => sendCommands([{ type: 'repairShip', shipId: ship.id }])}
        >
          🔧 {missing > 0 ? formatMoney(cost) : 'Intakt'}
        </Button>
      </div>
    </Card>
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
    <Card className="border-red-400/20">
      <CardTitle icon="💰">Verkaufen</CardTitle>
      <div className="flex items-center justify-between gap-2">
        <p className={muted}>
          {docked
            ? `20–50 % des Neupreises je nach Zustand.${cargo > 0 ? ` Die Ladung kommt ins Lager von ${where}.` : ''}`
            : '⚓ Verkaufen geht nur im Hafen.'}
        </p>
        <Button
          variant="danger"
          className="shrink-0"
          disabled={!docked}
          onClick={() => {
            if (!confirm(`„${ship.name}" für ${formatMoney(price)} verkaufen?`)) return;
            sendCommands([{ type: 'sellShip', shipId: ship.id }]);
            select(null);
          }}
        >
          {formatMoney(price)}
        </Button>
      </div>
    </Card>
  );
}

export function ShipPanel({ game, ship }: { game: GameState; ship: ShipState }) {
  return (
    <div className="space-y-3">
      <Header game={game} ship={ship} />
      <Stats game={game} ship={ship} />
      <Distress game={game} ship={ship} />
      <Position game={game} ship={ship} />
      <Cargo ship={ship} />
      <Handling game={game} ship={ship} />
      <Course game={game} ship={ship} />
      <Route game={game} ship={ship} />
      <Captain game={game} ship={ship} />
      <Refits game={game} ship={ship} />
      <Condition game={game} ship={ship} />
      <Security game={game} ship={ship} />
      <Icebreaker game={game} ship={ship} />
      <Exploration game={game} ship={ship} />
      <Sell game={game} ship={ship} />
    </div>
  );
}
