import { useState } from 'react';
import {
  hasHeadquarters,
  shipyardIslands,
  type GameState,
  type ShipDef,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { focusIsland, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Chip } from '../components/Cards.tsx';
import { card, muted } from '../components/cardStyles.ts';
import { Materials } from '../components/Materials.tsx';
import { Modal } from '../components/Modal.tsx';
import { formatMoney, islandName } from '../format.ts';
import { portIcon, shipIcon } from '../icons.ts';
import { planMaterials } from '../materials.ts';
import { unlockLock } from '../progress.ts';

/** "Küstenmotorschiff 2", counting up until no ship has that name yet. */
function newShipName(game: GameState, def: ShipDef): string {
  const taken = new Set(Object.values(game.ships).map((s) => s.name.toLocaleLowerCase('de')));
  for (let n = 1; ; n++) {
    const name = `${def.name} ${n}`;
    if (!taken.has(name.toLocaleLowerCase('de'))) return name;
  }
}

function Stat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg bg-sea-900/80 px-2 py-1" title={label}>
      <span aria-hidden>{icon}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

/** Buys ships at the main island, or at an island with a shipping office. */
export function ShipyardDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  const [chosen, setChosen] = useState<string | null>(null);
  if (!game) return null;
  const yards = shipyardIslands(game, definitions);
  const yardId = chosen && yards.includes(chosen) ? chosen : game.world.homeIslandId;
  const home = game.islands[yardId];
  const portLevel = home?.portLevel ?? 0;
  const owned = (type: string) => Object.values(game.ships).filter((s) => s.type === type).length;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="⚓ Werft"
      description={
        yards.length > 1
          ? 'Neue Schiffe laufen an der Hauptinsel, an einem Reedereikontor oder an einer Werft vom Stapel.'
          : 'Neue Schiffe laufen an der Hauptinsel vom Stapel.'
      }
    >
      <div className="space-y-4">
        <div className={`${card} flex items-center gap-3`}>
          <span aria-hidden className="text-3xl">
            ⚓
          </span>
          <div className="min-w-0 flex-1">
            <div className={muted}>
              {yardId === game.world.homeIslandId
                ? 'Hauptinsel'
                : hasHeadquarters(game, definitions, yardId)
                  ? '🏢 Reedereikontor'
                  : '⚓ Werft'}
            </div>
            <button
              type="button"
              className="font-semibold underline decoration-white/20 underline-offset-4 hover:decoration-white/60"
              onClick={() => {
                focusIsland(yardId);
                onOpenChange(false);
              }}
            >
              {islandName(game, yardId)}
            </button>
          </div>
          <Chip>
            {portIcon(portLevel)} {definitions.ports[portLevel]?.name ?? '–'}
          </Chip>
        </div>
        {yards.length > 1 ? (
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Werft">
            {yards.map((id) => (
              <Button
                key={id}
                role="radio"
                aria-checked={id === yardId}
                variant={id === yardId ? 'primary' : 'secondary'}
                className="min-h-8 text-xs"
                onClick={() => setChosen(id)}
              >
                {id === game.world.homeIslandId ? '⚓' : '🏢'} {islandName(game, id)}
              </Button>
            ))}
          </div>
        ) : null}
        <ul className="space-y-2">
          {Object.values(definitions.ships)
            .sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0))
            .map((def) => {
              const needsPort = (def.requiresPortLevel ?? 0) > portLevel;
              const lock = unlockLock(game, def.id, def.requiresRank);
              const count = owned(def.id);
              const plan = home ? planMaterials(home, def.materials, def.cost) : null;
              return (
                <li key={def.id} className={`${card} ${needsPort || lock ? 'opacity-70' : ''}`}>
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-sea-700/50 text-3xl"
                    >
                      {shipIcon(def.id)}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{def.name}</span>
                        {count > 0 ? <Chip>🚢 {count} in der Flotte</Chip> : null}
                      </div>
                      {def.description ? <p className={muted}>{def.description}</p> : null}
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {def.noCargo ? null : (
                          <Stat icon="📦" label="Ladung" value={`${def.capacity}`} />
                        )}
                        {def.passengers ? (
                          <Stat icon="🧑‍🤝‍🧑" label="Fahrgäste" value={`${def.passengers}`} />
                        ) : null}
                        {def.bulkOnly ? (
                          <Stat icon="⛏️" label="Nur Schüttgut" value="Schüttgut" />
                        ) : null}
                        {def.scoutRange ? (
                          <Stat icon="🔭" label="Sichtweite" value={`${def.scoutRange} sm`} />
                        ) : null}
                        {def.salvage ? (
                          <Stat icon="🛟" label="Hebt Wracks" value="Bergung" />
                        ) : null}
                        {def.icebreaker ? (
                          <Stat icon="🧊" label="Fährt durchs Eis" value="Eisbrecher" />
                        ) : null}
                        {def.tug ? (
                          <Stat icon="🪢" label="Hilft beim Anlegen" value="Anlegehilfe" />
                        ) : null}
                        <Stat icon="💨" label="Tempo" value={`${def.speedPerDay} sm/Tag`} />
                        <Stat
                          icon="🧾"
                          label="Unterhalt"
                          value={`${formatMoney(def.upkeepPerDay)}/Tag`}
                        />
                        {def.reefer ? <Stat icon="🧊" label="Kühlräume" value="Kühlung" /> : null}
                        {def.ownGearUnitsPerHour ? (
                          <Stat
                            icon="🏗️"
                            label="Eigene Kräne"
                            value={`${def.ownGearUnitsPerHour}/h`}
                          />
                        ) : null}
                      </div>
                      {needsPort ? (
                        <p className="text-xs text-sun-400">
                          🔒 Braucht an dieser Werft:{' '}
                          {definitions.ports[def.requiresPortLevel ?? 0]?.name}
                        </p>
                      ) : null}
                      {lock ? <p className="text-xs text-sun-400">{lock}</p> : null}
                      {home && plan && !lock ? (
                        <Materials island={home} materials={def.materials} plan={plan} />
                      ) : null}
                    </div>
                    <Button
                      variant="primary"
                      className="shrink-0"
                      disabled={
                        !plan ||
                        needsPort ||
                        lock !== null ||
                        plan.blocked ||
                        game.money < plan.total
                      }
                      onClick={() => {
                        sendCommands([
                          ...(plan?.prefix ?? []),
                          {
                            type: 'buyShip',
                            shipType: def.id,
                            name: newShipName(game, def),
                            islandId: yardId,
                          },
                        ]);
                        onOpenChange(false);
                      }}
                    >
                      🛒 {formatMoney(plan?.total ?? def.cost)}
                    </Button>
                  </div>
                </li>
              );
            })}
        </ul>
        <p className={muted}>
          ✏️ Umbenennen kannst du ein Schiff mit dem Stift neben seinem Namen.
        </p>
      </div>
    </Modal>
  );
}
