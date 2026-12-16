import { Fragment } from 'react';
import { freeBuildSlots, type GameState, type IslandState } from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { depositIcon } from '../../render/deposits.ts';
import { select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Card, CardTitle, Chip } from '../components/Cards.tsx';
import { card, muted } from '../components/cardStyles.ts';
import { Modal } from '../components/Modal.tsx';
import { Materials } from '../components/Materials.tsx';
import { Recipe } from '../components/Recipe.tsx';
import { formatDuration, formatMoney } from '../format.ts';
import { buildingIcon } from '../icons.ts';
import { planMaterials } from '../materials.ts';
import { rankLock } from '../progress.ts';

function BuildList({
  game,
  island,
  onBuilt,
}: {
  game: GameState;
  island: IslandState;
  onBuilt: () => void;
}) {
  const free = freeBuildSlots(game, island);
  const all = Object.values(definitions.buildings);
  const possible = all.filter((d) => !d.requiresDeposit || island.deposits.includes(d.id));
  const elsewhere = all.filter((d) => d.requiresDeposit && !island.deposits.includes(d.id));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={free === 0 ? 'sun' : undefined}>
          🏗️ {free} von {island.buildSlots} Bauplätzen frei
        </Chip>
        <Chip tone={game.money < 0 ? 'sun' : undefined}>
          💰 Kontostand {formatMoney(game.money)}
        </Chip>
      </div>
      {free === 0 ? (
        <p className="rounded-lg bg-sun-400/15 px-3 py-2 text-sm text-sun-400">
          ⚠️ Alle Bauplätze dieser Insel sind belegt. Verkaufe ein Gebäude, um Platz zu schaffen.
        </p>
      ) : null}
      <ul className="grid gap-2 sm:grid-cols-2">
        {possible.map((def) => {
          const plan = planMaterials(island, def.materials, def.cost);
          const lock = rankLock(game, def.requiresRank);
          return (
            <li key={def.id} className={`${card} flex flex-col gap-2`}>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-2xl"
                >
                  {buildingIcon(def.id)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{def.name}</div>
                  {def.requiresDeposit ? (
                    <div className="text-xs text-sun-400">
                      {depositIcon(def.id)} nutzt das Vorkommen hier
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                <Recipe inputs={def.inputs} outputs={def.outputs} />
                <span className={muted}>⏱ {formatDuration(def.cycleTicks)}</span>
              </div>
              {lock ? (
                <p className="text-xs text-sun-400">{lock}</p>
              ) : (
                <Materials island={island} materials={def.materials} plan={plan} />
              )}
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/5 pt-2">
                <span className={muted}>🧾 {formatMoney(def.upkeepPerDay)}/Tag</span>
                <Button
                  variant="primary"
                  className="min-h-8 text-xs"
                  disabled={free === 0 || lock !== null || plan.blocked || game.money < plan.total}
                  onClick={() => {
                    sendCommands([
                      ...plan.prefix,
                      { type: 'buildBuilding', islandId: island.id, buildingType: def.id },
                    ]);
                    onBuilt();
                  }}
                >
                  🔨 {formatMoney(plan.total)}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {elsewhere.length > 0 ? (
        <Card>
          <CardTitle icon="🔒">Braucht ein Vorkommen, das es hier nicht gibt</CardTitle>
          <ul className="space-y-1.5 text-sm">
            {elsewhere.map((d) => {
              const where = Object.values(game.islands).filter((i) => i.deposits.includes(d.id));
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-x-2">
                  <span aria-hidden>{buildingIcon(d.id)}</span>
                  <span className="font-medium">{d.name}</span>
                  <span className={muted}>
                    {depositIcon(d.id)}{' '}
                    {where.length === 0 ? (
                      'auf keiner Insel'
                    ) : (
                      <>
                        auf{' '}
                        {where.map((i, n) => (
                          <Fragment key={i.id}>
                            {n > 0 ? ', ' : ''}
                            <button
                              type="button"
                              className="underline decoration-white/20 underline-offset-2 hover:decoration-white/60"
                              onClick={() => select({ kind: 'island', id: i.id })}
                            >
                              {i.name}
                            </button>
                            {i.unlocked ? '' : ' 🔒'}
                          </Fragment>
                        ))}
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

/** Building on the selected island; the HUD button is only active with a developed island selected. */
export function BuildDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  const selection = useGameStore((s) => s.selection);
  if (!game) return null;
  const island = selection?.kind === 'island' ? game.islands[selection.id] : undefined;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={island ? `🔨 Bauen auf ${island.name}` : '🔨 Bauen'}
      description="Gebäude produzieren ins Lager der Insel."
    >
      {!island ? (
        <p className="text-sm text-sand-200/60">🗺️ Wähle zuerst eine Insel auf der Karte aus.</p>
      ) : !island.unlocked ? (
        <p className="text-sm text-sand-200/60">
          🔒 {island.name} ist noch nicht erschlossen. Erschließe sie im Insel-Menü, um dort zu
          bauen.
        </p>
      ) : (
        <BuildList game={game} island={island} onBuilt={() => onOpenChange(false)} />
      )}
    </Modal>
  );
}
