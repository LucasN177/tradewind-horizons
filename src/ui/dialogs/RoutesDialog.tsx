import { useState } from 'react';
import type { GameState, RouteStop, StopAction, StopActionType } from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { Section } from '../components/Section.tsx';
import { goodName, islandName } from '../format.ts';

const actionLabel: Record<StopActionType, string> = {
  load: 'Laden',
  unload: 'Ausladen ins Lager',
  sell: 'Am Markt verkaufen',
  deliver: 'An Vertrag liefern',
};

const inputClass = 'rounded-lg bg-sea-950 px-2 py-1.5 text-sm';

function describeStop(game: GameState, stop: RouteStop): string {
  const actions = stop.actions
    .map(
      (a) =>
        `${actionLabel[a.type]} ${a.amount === 'all' ? 'alles' : a.amount} ${goodName(a.good)}`,
    )
    .join(', ');
  return `${islandName(game, stop.islandId)}${actions ? `: ${actions}` : ''}${stop.waitUntilFull ? ' (wartet bis voll)' : ''}`;
}

function validate(stops: RouteStop[]): string | null {
  if (stops.length < 2) return 'Eine Route braucht mindestens zwei Stopps.';
  for (let i = 0; i < stops.length; i++) {
    const next = stops[(i + 1) % stops.length];
    if (next && stops[i]?.islandId === next.islandId) {
      return 'Zwei aufeinanderfolgende Stopps (auch letzter → erster) dürfen nicht dieselbe Insel sein.';
    }
  }
  return null;
}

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
    <div className="flex flex-wrap items-center gap-1">
      <select
        className={inputClass}
        value={action.type}
        onChange={(e) => onChange({ ...action, type: e.target.value as StopActionType })}
        aria-label="Aktion"
      >
        {Object.entries(actionLabel).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <select
        className={inputClass}
        value={action.good}
        onChange={(e) => onChange({ ...action, good: e.target.value })}
        aria-label="Ware"
      >
        {Object.values(definitions.goods).map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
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
      <Button
        variant="ghost"
        className="min-h-8 px-2"
        onClick={onRemove}
        aria-label="Aktion entfernen"
      >
        ×
      </Button>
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

  return (
    <div className="space-y-3">
      <label className="flex flex-col gap-1 text-sm">
        Name
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <ol className="space-y-3">
        {stops.map((stop, index) => (
          <li key={index} className="space-y-2 rounded-lg bg-sea-950/60 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-sand-200/60">Stopp {index + 1}</span>
              <select
                className={inputClass}
                value={stop.islandId}
                onChange={(e) => updateStop(index, { ...stop, islandId: e.target.value })}
                aria-label="Insel"
              >
                {islandIds.map((id) => (
                  <option key={id} value={id}>
                    {islandName(game, id)}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={stop.waitUntilFull === true}
                  onChange={(e) => updateStop(index, { ...stop, waitUntilFull: e.target.checked })}
                />
                warten bis voll (max. 1 Tag)
              </label>
              <Button
                variant="ghost"
                className="ml-auto min-h-8 text-xs"
                disabled={stops.length <= 2}
                onClick={() => setStops((l) => l.filter((_, i) => i !== index))}
              >
                Stopp entfernen
              </Button>
            </div>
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
                  updateStop(index, { ...stop, actions: stop.actions.filter((_, j) => j !== ai) })
                }
              />
            ))}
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
              + Aktion
            </Button>
          </li>
        ))}
      </ol>
      <Button
        variant="ghost"
        onClick={() => setStops((l) => [...l, { islandId: islandIds[0] ?? '', actions: [] }])}
      >
        + Stopp
      </Button>
      {error ? <p className="text-sm text-sun-400">{error}</p> : null}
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
          Route anlegen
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
  const routes = Object.values(game.routes);

  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setEditing(false);
      }}
      title="Routen"
      description="Routen legen fest, wo Schiffe laden, ausladen und verkaufen."
    >
      {editing ? (
        <RouteEditor game={game} onDone={() => setEditing(false)} />
      ) : (
        <div className="space-y-4">
          <Section title="Bestehende Routen">
            {routes.length === 0 ? (
              <p className="text-sm text-sand-200/60">Noch keine Routen.</p>
            ) : null}
            <ul className="space-y-2">
              {routes.map((route) => {
                const ships = Object.values(game.ships).filter((s) => s.routeId === route.id);
                return (
                  <li key={route.id} className="rounded-lg bg-sea-950/60 p-2 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium">{route.name}</div>
                      <Button
                        variant="ghost"
                        className="min-h-7 px-2 text-xs text-red-300"
                        onClick={() => {
                          const note = ships.length
                            ? ` ${ships.length === 1 ? 'Ein Schiff fährt' : `${ships.length} Schiffe fahren`} dann keine Route mehr und ${ships.length === 1 ? 'wartet' : 'warten'} im nächsten Hafen.`
                            : '';
                          if (confirm(`Route „${route.name}" löschen?${note}`))
                            sendCommands([{ type: 'deleteRoute', routeId: route.id }]);
                        }}
                      >
                        Löschen
                      </Button>
                    </div>
                    <ol className="list-decimal pl-5 text-xs text-sand-200/70">
                      {route.stops.map((stop, i) => (
                        <li key={i}>{describeStop(game, stop)}</li>
                      ))}
                    </ol>
                    <div className="mt-1 text-xs text-sand-200/60">
                      {ships.length
                        ? `Schiffe: ${ships.map((s) => s.name).join(', ')}`
                        : 'Kein Schiff zugewiesen – im Schiffs-Panel zuweisen.'}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Section>
          <Button variant="primary" onClick={() => setEditing(true)}>
            Neue Route
          </Button>
        </div>
      )}
    </Modal>
  );
}
