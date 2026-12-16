import { Fragment } from 'react';
import { freeBuildSlots, type GameState, type IslandState } from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { depositIcon } from '../../render/deposits.ts';
import { select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { Section } from '../components/Section.tsx';
import { formatMoney, recipe } from '../format.ts';

function BuildList({ game, island }: { game: GameState; island: IslandState }) {
  const free = freeBuildSlots(game, island);
  const all = Object.values(definitions.buildings);
  const possible = all.filter((d) => !d.requiresDeposit || island.deposits.includes(d.id));
  const elsewhere = all.filter((d) => d.requiresDeposit && !island.deposits.includes(d.id));
  return (
    <div className="space-y-5">
      <Section
        title="Gebäude"
        aside={
          <span className={`text-xs ${free === 0 ? 'text-sun-400' : 'text-sand-200/60'}`}>
            {free} von {island.buildSlots} Plätzen frei
          </span>
        }
      >
        <ul className="space-y-2">
          {possible.map((def) => (
            <li
              key={def.id}
              className="flex items-center justify-between gap-3 rounded-lg bg-sea-950/60 p-3 text-sm"
            >
              <div>
                <div className="font-medium">
                  {def.requiresDeposit ? (
                    <span className="mr-1" title="Nutzt das Vorkommen dieser Insel">
                      {depositIcon(def.id)}
                    </span>
                  ) : null}
                  {def.name}
                </div>
                <div className="text-xs text-sand-200/60">
                  {recipe(def.inputs, def.outputs)} · Unterhalt {formatMoney(def.upkeepPerDay)}
                  /Tag
                </div>
              </div>
              <Button
                variant="primary"
                className="shrink-0"
                disabled={free === 0 || game.money < def.cost}
                onClick={() =>
                  sendCommands([
                    { type: 'buildBuilding', islandId: island.id, buildingType: def.id },
                  ])
                }
              >
                {formatMoney(def.cost)}
              </Button>
            </li>
          ))}
        </ul>
        {free === 0 ? (
          <p className="text-xs text-sun-400">Alle Bauplätze dieser Insel sind belegt.</p>
        ) : null}
      </Section>
      {elsewhere.length > 0 ? (
        <Section title="Braucht ein Vorkommen, das es hier nicht gibt">
          <ul className="space-y-1 text-xs text-sand-200/60">
            {elsewhere.map((d) => {
              const where = Object.values(game.islands).filter((i) => i.deposits.includes(d.id));
              return (
                <li key={d.id}>
                  <span aria-hidden>{depositIcon(d.id)}</span> {d.name} ·{' '}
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
                </li>
              );
            })}
          </ul>
        </Section>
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
      title={island ? `Bauen auf ${island.name}` : 'Bauen'}
      description="Gebäude produzieren ins Lager der Insel."
    >
      {!island ? (
        <p className="text-sm text-sand-200/60">Wähle zuerst eine Insel auf der Karte aus.</p>
      ) : !island.unlocked ? (
        <p className="text-sm text-sand-200/60">
          {island.name} ist noch nicht erschlossen. Erschließe sie im Insel-Menü, um dort zu bauen.
        </p>
      ) : (
        <BuildList game={game} island={island} />
      )}
    </Modal>
  );
}
