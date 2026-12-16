import { useState } from 'react';
import type {
  GameState,
  RouteState,
  RouteStop,
  StopAction,
  StopActionType,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Card, CardTitle, Chip, IconButton, Tile } from '../components/Cards.tsx';
import { muted } from '../components/cardStyles.ts';
import { Modal } from '../components/Modal.tsx';
import { formatMoney, islandName } from '../format.ts';
import { actionIcon, goodIcon, shipIcon } from '../icons.ts';

const ACTIONS: { type: StopActionType; label: string }[] = [
  { type: 'load', label: 'Laden' },
  { type: 'unload', label: 'Ausladen ins Lager' },
  { type: 'sell', label: 'Am Markt verkaufen' },
  { type: 'deliver', label: 'An Vertrag liefern' },
];

const inputClass =
  'rounded-lg bg-sea-900 px-2 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-sun-400';

function validate(stops: RouteStop[]): string | null {
  if (stops.length < 2) return 'Eine Route braucht mindestens zwei Halte.';
  for (let i = 0; i < stops.length; i++) {
    const next = stops[(i + 1) % stops.length];
    if (next && stops[i]?.islandId === next.islandId) {
      return 'Zwei aufeinanderfolgende Halte (auch letzter → erster) dürfen nicht dieselbe Insel sein.';
    }
  }
  return null;
}

/* The route at a glance: its stops as a row of islands with their tasks, looping back. */

function StopTasks({ stop }: { stop: RouteStop }) {
  if (stop.actions.length === 0 && !stop.waitUntilFull)
    return <span className="text-[11px] text-sand-200/40">nur anlegen</span>;
  return (
    <span className="flex flex-wrap justify-center gap-x-1.5 text-sm text-sand-200/80">
      {stop.actions.map((a, k) => (
        <span
          key={k}
          title={`${ACTIONS.find((x) => x.type === a.type)?.label ?? a.type}: ${a.amount === 'all' ? 'alles' : a.amount} ${definitions.goods[a.good]?.name ?? a.good}`}
        >
          {actionIcon(a.type)}
          {goodIcon(a.good)}
          {a.amount === 'all' ? '' : ` ${a.amount}`}
        </span>
      ))}
      {stop.waitUntilFull ? <span title="Wartet, bis das Schiff voll ist">⏳</span> : null}
    </span>
  );
}

function RouteLine({ game, stops }: { game: GameState; stops: readonly RouteStop[] }) {
  return (
    <ol className="flex flex-wrap items-stretch gap-1" aria-label="Halte">
      {stops.map((stop, i) => (
        <li key={i} className="flex items-center gap-1">
          <div className="flex min-w-24 flex-col items-center gap-0.5 rounded-xl bg-sea-900/80 px-2 py-1.5">
            <span className="flex items-center gap-1 text-xs font-semibold">
              <span className="flex size-4 items-center justify-center rounded-full bg-sun-400 text-[10px] text-sea-950">
                {i + 1}
              </span>
              {islandName(game, stop.islandId)}
            </span>
            <StopTasks stop={stop} />
          </div>
          <span aria-hidden className="text-sand-200/40">
            {i < stops.length - 1 ? '→' : '↩'}
          </span>
        </li>
      ))}
    </ol>
  );
}

/* List of routes. */

function RouteCard({
  game,
  route,
  onClose,
}: {
  game: GameState;
  route: RouteState;
  onClose: () => void;
}) {
  const ships = Object.values(game.ships).filter((s) => s.routeId === route.id);
  const idle = Object.values(game.ships).filter((s) => s.routeId === null);
  const totals = game.finances.routes[route.id];
  const result = totals ? totals.income - totals.expenses : null;
  return (
    <Card>
      <CardTitle
        icon="🧭"
        aside={
          <span className="flex items-center gap-1">
            {result !== null ? (
              <span
                className={`text-xs font-semibold tabular-nums ${result >= 0 ? 'text-emerald-300' : 'text-sun-400'}`}
                title="Einnahmen minus Kosten der Schiffe auf dieser Route"
              >
                {result >= 0 ? '+' : '−'}
                {formatMoney(Math.abs(result))}
              </span>
            ) : null}
            <IconButton
              icon="🗑️"
              danger
              label={`Route „${route.name}" löschen`}
              onClick={() => {
                const note = ships.length
                  ? ` ${ships.length === 1 ? 'Ein Schiff fährt' : `${ships.length} Schiffe fahren`} dann keine Route mehr und ${ships.length === 1 ? 'wartet' : 'warten'} im nächsten Hafen.`
                  : '';
                if (confirm(`Route „${route.name}" löschen?${note}`))
                  sendCommands([{ type: 'deleteRoute', routeId: route.id }]);
              }}
            />
          </span>
        }
      >
        {route.name}
      </CardTitle>
      <RouteLine game={game} stops={route.stops} />
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
        {ships.map((ship) => (
          <button
            key={ship.id}
            type="button"
            onClick={() => {
              select({ kind: 'ship', id: ship.id });
              onClose();
            }}
            className="rounded-full focus-visible:outline-2 focus-visible:outline-sun-400"
            title={`${ship.name} öffnen`}
          >
            <Chip>
              {shipIcon(ship.type)} {ship.name}
            </Chip>
          </button>
        ))}
        {ships.length === 0 ? <Chip tone="sun">⚠️ Kein Schiff</Chip> : null}
        {idle.length > 0 ? (
          <select
            className={`${inputClass} ml-auto text-xs`}
            aria-label={`Schiff auf „${route.name}" schicken`}
            value=""
            onChange={(e) => {
              if (e.target.value)
                sendCommands([{ type: 'assignRoute', shipId: e.target.value, routeId: route.id }]);
            }}
          >
            <option value="">➕ Schiff zuweisen …</option>
            {idle.map((ship) => (
              <option key={ship.id} value={ship.id}>
                {shipIcon(ship.type)} {ship.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>
    </Card>
  );
}

function RouteList({
  game,
  onNew,
  onClose,
}: {
  game: GameState;
  onNew: () => void;
  onClose: () => void;
}) {
  const routes = Object.values(game.routes);
  const idle = Object.values(game.ships).filter((s) => s.routeId === null).length;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
        <Tile icon="🧭" label="Routen" value={routes.length} />
        <Tile
          icon="⛵"
          label="Schiffe ohne Route"
          value={idle}
          tone={idle > 0 ? 'warn' : undefined}
        />
        <Button variant="primary" className="h-full px-4" onClick={onNew}>
          ➕ Neue Route
        </Button>
      </div>
      {routes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 p-6 text-center">
          <div className="text-4xl" aria-hidden>
            🗺️
          </div>
          <p className="mt-2 text-sm text-sand-200/70">
            Noch keine Routen. Eine Route sagt deinen Schiffen, wo sie laden, ausladen und
            verkaufen.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {routes.map((route) => (
            <li key={route.id}>
              <RouteCard game={game} route={route} onClose={onClose} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Editor. */

function ActionEditor({
  action,
  onChange,
  onRemove,
}: {
  action: StopAction;
  onChange: (a: StopAction) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-sea-900/60 p-1.5">
      <div role="radiogroup" aria-label="Aufgabe" className="flex gap-0.5">
        {ACTIONS.map(({ type, label }) => (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={action.type === type}
            aria-label={label}
            title={label}
            onClick={() => onChange({ ...action, type })}
            className={`flex size-8 items-center justify-center rounded-lg text-base transition-colors focus-visible:outline-2 focus-visible:outline-sun-400 ${
              action.type === type ? 'bg-sun-400' : 'bg-white/5 grayscale hover:bg-white/10'
            }`}
          >
            <span aria-hidden>{actionIcon(type)}</span>
          </button>
        ))}
      </div>
      <select
        className={`${inputClass} min-w-0 flex-1`}
        value={action.good}
        onChange={(e) => onChange({ ...action, good: e.target.value })}
        aria-label="Ware"
      >
        {Object.values(definitions.goods).map((g) => (
          <option key={g.id} value={g.id}>
            {goodIcon(g.id)} {g.name}
          </option>
        ))}
      </select>
      <input
        className={`${inputClass} w-20`}
        inputMode="numeric"
        placeholder="alles"
        aria-label="Menge (leer = alles)"
        value={action.amount === 'all' ? '' : String(action.amount)}
        onChange={(e) => {
          const n = Number.parseInt(e.target.value, 10);
          onChange({ ...action, amount: Number.isFinite(n) && n > 0 ? n : 'all' });
        }}
      />
      <IconButton icon="✖️" label="Aufgabe entfernen" onClick={onRemove} />
    </div>
  );
}

function RouteEditor({ game, onDone }: { game: GameState; onDone: () => void }) {
  const islandIds = Object.values(game.islands)
    .filter((i) => i.unlocked)
    .map((i) => i.id);
  const firstGood = Object.keys(definitions.goods)[0] ?? '';
  const [name, setName] = useState(`Route ${Object.keys(game.routes).length + 1}`);
  const [stops, setStops] = useState<RouteStop[]>(() =>
    islandIds.slice(0, 2).map((islandId, i) => ({
      islandId,
      actions: [{ type: i === 0 ? 'load' : 'unload', good: firstGood, amount: 'all' }],
    })),
  );
  const error = validate(stops);

  const updateStop = (index: number, stop: RouteStop) =>
    setStops((list) => list.map((s, i) => (i === index ? stop : s)));
  const move = (index: number, by: number) =>
    setStops((list) => {
      const target = index + by;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      const [item] = copy.splice(index, 1);
      if (item) copy.splice(target, 0, item);
      return copy;
    });

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm">
        <span aria-hidden className="text-lg">
          🏷️
        </span>
        <span className="sr-only">Name</span>
        <input
          className={`${inputClass} flex-1 text-base font-semibold`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Name der Route"
        />
      </label>

      <Card>
        <CardTitle icon="🗺️">Vorschau</CardTitle>
        <RouteLine game={game} stops={stops} />
      </Card>

      <ol className="space-y-2">
        {stops.map((stop, index) => (
          <li key={index} className="rounded-xl border border-white/5 bg-sea-950/60 p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sun-400 text-sm font-bold text-sea-950">
                {index + 1}
              </span>
              <span aria-hidden>🏝️</span>
              <select
                className={`${inputClass} min-w-0 flex-1`}
                value={stop.islandId}
                onChange={(e) => updateStop(index, { ...stop, islandId: e.target.value })}
                aria-label={`Insel für Halt ${index + 1}`}
              >
                {islandIds.map((id) => (
                  <option key={id} value={id}>
                    {islandName(game, id)}
                  </option>
                ))}
              </select>
              <IconButton
                icon="⬆️"
                label="Halt nach vorne"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              />
              <IconButton
                icon="⬇️"
                label="Halt nach hinten"
                disabled={index === stops.length - 1}
                onClick={() => move(index, 1)}
              />
              <IconButton
                icon="🗑️"
                danger
                label="Halt entfernen"
                disabled={stops.length <= 2}
                onClick={() => setStops((l) => l.filter((_, i) => i !== index))}
              />
            </div>
            <div className="space-y-1.5">
              {stop.actions.map((action, ai) => (
                <ActionEditor
                  key={ai}
                  action={action}
                  onChange={(a) =>
                    updateStop(index, {
                      ...stop,
                      actions: stop.actions.map((x, j) => (j === ai ? a : x)),
                    })
                  }
                  onRemove={() =>
                    updateStop(index, {
                      ...stop,
                      actions: stop.actions.filter((_, j) => j !== ai),
                    })
                  }
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="ghost"
                className="min-h-8 text-xs"
                onClick={() =>
                  updateStop(index, {
                    ...stop,
                    actions: [...stop.actions, { type: 'load', good: firstGood, amount: 'all' }],
                  })
                }
              >
                ➕ Aufgabe
              </Button>
              <label className="flex items-center gap-1.5 text-xs text-sand-200/80">
                <input
                  type="checkbox"
                  className="accent-sun-400"
                  checked={stop.waitUntilFull === true}
                  onChange={(e) => updateStop(index, { ...stop, waitUntilFull: e.target.checked })}
                />
                ⏳ Warten bis voll (max. 1 Tag)
              </label>
            </div>
          </li>
        ))}
      </ol>
      <Button
        variant="ghost"
        className="w-full border border-dashed border-white/15"
        onClick={() => setStops((l) => [...l, { islandId: islandIds[0] ?? '', actions: [] }])}
      >
        ➕ Halt hinzufügen
      </Button>
      <p className={muted}>
        🏗️ Laden · 📦 Ausladen ins Lager · 💰 Am Markt verkaufen · 📜 An Vertrag liefern. Ohne Menge
        wird so viel wie möglich bewegt.
      </p>
      {error ? (
        <p className="rounded-lg bg-sun-400/15 px-3 py-2 text-sm text-sun-400">⚠️ {error}</p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Abbrechen
        </Button>
        <Button
          variant="primary"
          disabled={error !== null}
          onClick={() => {
            sendCommands([{ type: 'createRoute', name: name.trim() || 'Route', stops }]);
            onDone();
          }}
        >
          ✅ Route anlegen
        </Button>
      </div>
    </div>
  );
}

export function RoutesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  const [editing, setEditing] = useState(false);
  if (!game) return null;

  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setEditing(false);
      }}
      title={editing ? '🗺️ Neue Route' : '🧭 Routen'}
      description={
        editing
          ? 'Lege die Halte in ihrer Reihenfolge fest und was das Schiff dort tut.'
          : 'Routen legen fest, wo Schiffe laden, ausladen und verkaufen.'
      }
    >
      {editing ? (
        <RouteEditor game={game} onDone={() => setEditing(false)} />
      ) : (
        <RouteList game={game} onNew={() => setEditing(true)} onClose={() => onOpenChange(false)} />
      )}
    </Modal>
  );
}
