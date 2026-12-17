import { useState } from 'react';
import {
  canCarry,
  shipCapacity,
  shipCargoTotal,
  shipNearbyIsland,
  type GameState,
  type ShipState,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { sendCommands, setCourse, setPlottingCourse } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Card, CardTitle, Chip } from '../components/Cards.tsx';
import { muted } from '../components/cardStyles.ts';
import { formatNumber, goodName, islandName } from '../format.ts';
import { goodIcon } from '../icons.ts';

/** "Alles": the core moves as much as fits and is there. */
const ALL = 1_000_000;
const STEPS = [10, 50, ALL] as const;

/** Manual course: right-click on the map, a tap after "Kurs setzen", or an island from the list. */
export function Course({ game, ship }: { game: GameState; ship: ShipState }) {
  const plotting = useGameStore((s) => s.plottingCourse);
  const here = ship.location.kind === 'docked' ? ship.location.islandId : null;
  const islands = Object.values(game.islands)
    .filter((i) => i.unlocked && i.id !== here)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return (
    <Card>
      <CardTitle icon="🧭" aside={ship.routeId ? <Chip tone="sun">verlässt Route</Chip> : null}>
        Kurs setzen
      </CardTitle>
      <p className={`mb-2 ${muted}`}>
        🖱️ Rechtsklick auf die Karte schickt das Schiff dorthin: auf eine Insel zum Anlegen, aufs
        Meer zum Ankern. Ein Kurs von Hand beendet die Route.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={plotting ? 'primary' : 'secondary'}
          className="min-h-9 text-sm"
          aria-pressed={plotting}
          onClick={() => setPlottingCourse(!plotting)}
        >
          {plotting ? '👆 Tippe auf die Karte … (abbrechen)' : '📍 Ziel antippen'}
        </Button>
        <select
          className="min-w-0 flex-1 rounded-lg bg-sea-900 px-2 py-2 text-sm"
          aria-label="Zu einer Insel fahren"
          value=""
          onChange={(e) => {
            if (e.target.value) setCourse({ kind: 'island', islandId: e.target.value });
          }}
        >
          <option value="">🏝️ Zu Insel fahren …</option>
          {islands.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </div>
    </Card>
  );
}

/** Loading and unloading by hand while the ship lies at (or anchors close to) a developed island. */
export function Handling({ game, ship }: { game: GameState; ship: ShipState }) {
  const [step, setStep] = useState<number>(10);
  const island = shipNearbyIsland(game, ship);
  if (!island) return null;
  if (!island.unlocked) {
    return (
      <Card>
        <CardTitle icon="🏗️">Laden &amp; Entladen</CardTitle>
        <p className={muted}>🔒 {island.name} ist nicht erschlossen: kein Lager zum Laden.</p>
      </Card>
    );
  }
  const capacity = shipCapacity(definitions, ship);
  const space = capacity - shipCargoTotal(ship);
  const goods = Object.keys(definitions.goods).filter(
    (good) => (island.storage[good] ?? 0) > 0 || (ship.cargo[good] ?? 0) > 0,
  );
  const transfer = (good: string, direction: 'load' | 'unload') =>
    sendCommands([{ type: 'transferCargo', shipId: ship.id, good, amount: step, direction }]);

  return (
    <Card>
      <CardTitle icon="🏗️" aside={<Chip>📦 {formatNumber(space)} frei</Chip>}>
        Laden &amp; Entladen · {islandName(game, island.id)}
      </CardTitle>
      <div role="radiogroup" aria-label="Menge" className="mb-2 flex gap-1">
        {STEPS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={step === n}
            onClick={() => setStep(n)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sun-400 ${
              step === n ? 'bg-sun-400 text-sea-950' : 'bg-white/5 hover:bg-white/10'
            }`}
          >
            {n === ALL ? 'Alles' : `${n} Stück`}
          </button>
        ))}
      </div>
      {goods.length === 0 ? (
        <p className={muted}>Weder im Lager noch an Bord sind Waren.</p>
      ) : (
        <ul className="space-y-1.5">
          {goods.map((good) => {
            const stored = island.storage[good] ?? 0;
            const aboard = ship.cargo[good] ?? 0;
            const carriable = canCarry(game, definitions, ship.type, good);
            return (
              <li
                key={good}
                className="flex items-center gap-2 rounded-lg bg-sea-900/80 px-2 py-1.5 text-sm"
              >
                <span aria-hidden className="text-lg leading-none">
                  {goodIcon(good)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{goodName(good)}</div>
                  <div className="text-xs text-sand-200/60 tabular-nums">
                    🏠 {formatNumber(stored)} · 🚢 {formatNumber(aboard)}
                  </div>
                </div>
                <Button
                  className="min-h-8 px-2 text-xs"
                  disabled={stored === 0 || space <= 0 || !carriable}
                  title={
                    carriable ? 'Aus dem Lager aufs Schiff' : 'Kühlware braucht ein Kühlschiff'
                  }
                  onClick={() => transfer(good, 'load')}
                >
                  🏗️ Laden
                </Button>
                <Button
                  className="min-h-8 px-2 text-xs"
                  disabled={aboard === 0}
                  title="Vom Schiff ins Lager"
                  onClick={() => transfer(good, 'unload')}
                >
                  📦 Entladen
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
