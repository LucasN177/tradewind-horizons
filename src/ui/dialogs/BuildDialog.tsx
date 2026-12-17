import { Fragment, useState } from 'react';
import {
  buildSlotCost,
  canalsActive,
  canalToll,
  constructionCost,
  constructionDiscount,
  countOnIsland,
  freeBuildSlots,
  currentSeason,
  isDiscovered,
  spoilageActive,
  type BuildingDef,
  type GameState,
  type IslandState,
} from '../../core/index.ts';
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
import { formatDuration, formatMoney, harvestSeasons, seasonIcon } from '../format.ts';
import { buildingIcon } from '../icons.ts';
import { BUILD_STAGES, buildingStage, inputsAvailable, type BuildStage } from '../islandHelpers.ts';
import { planMaterials } from '../materials.ts';
import { unlockLock } from '../progress.ts';

/** What a building without goods output does: rent, growth or a lasting bonus. */
function Effects({
  def,
  game,
  island,
}: {
  def: BuildingDef;
  game: GameState;
  island: IslandState;
}) {
  const parts: string[] = [];
  if (def.incomePerCycle) parts.push(`💰 +${formatMoney(def.incomePerCycle)}`);
  if (def.growthPerCycle) parts.push(`🌇 +${def.growthPerCycle} Wohlstand`);
  if (def.marketBonusPercent) parts.push(`🏷️ +${def.marketBonusPercent} % Preise`);
  if (def.demandBonusPercent) parts.push(`🛍️ +${def.demandBonusPercent} % Nachfrage`);
  if (def.headquarters) parts.push('⚓ Werft · +Ansehen');
  if (def.costDiscountPercent) parts.push(`📐 −${def.costDiscountPercent} % Baukosten`);
  if (def.guardRadius) parts.push(`🛡️ Keine Piraten im Umkreis von ${def.guardRadius} sm`);
  if (def.stormHarbour) parts.push('⛈️ Schiffe laufen auch im Sturm aus');
  if (def.shipyard) parts.push('⚓ Schiffskauf · Reparatur −30 %');
  if (def.dryDock) parts.push('🛠️ Generalüberholung');
  if (def.craneUnitsPerHour) parts.push(`🏗️ Hafen mind. ${def.craneUnitsPerHour} Einheiten/h`);
  if (def.canal)
    parts.push(
      '🚧 Abkürzung durch die Insel',
      `🪙 Maut ${formatMoney(canalToll(game, island))}/Tag`,
    );
  if (def.pilotStation) parts.push('🧭 Anlegen ×2 schneller · Liegegeld −50 % · Kanal zügiger');
  if (def.coldStorage)
    parts.push(spoilageActive(game) ? '🧊 Kühlware verdirbt nicht' : '🧊 Verderb ist aus');
  const season = currentSeason(game);
  if (def.seasonalOutput && season) {
    const table = def.seasonalOutput;
    if (Object.values(table).some((p) => p === 0)) parts.push(`🧺 Ernte: ${harvestSeasons(table)}`);
    if (table[season] !== 100) parts.push(`${seasonIcon[season]} jetzt ${table[season]} % Ertrag`);
  }
  if (parts.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-sun-400">
      {def.inputs.length > 0 ? <span aria-hidden>→</span> : null}
      {parts.map((p) => (
        <span key={p} className="whitespace-nowrap">
          {p}
        </span>
      ))}
    </span>
  );
}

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
  const slotCost = buildSlotCost(game, island);
  const discount = constructionDiscount(game, definitions);
  const all = Object.values(definitions.buildings);
  const [onlySupplied, setOnlySupplied] = useState(true);
  const canals = canalsActive(game);
  const buildable = all.filter(
    (d) =>
      (!d.requiresDeposit || island.deposits.includes(d.id)) &&
      (canals || (!d.canal && !d.pilotStation)),
  );
  const possible = onlySupplied
    ? buildable.filter((d) => inputsAvailable(game, island, d))
    : buildable;
  const hidden = buildable.length - possible.length;
  const [chosen, setStage] = useState<BuildStage | null>(null);
  const stage =
    chosen ??
    BUILD_STAGES.find((s) => possible.some((d) => buildingStage(d) === s.id))?.id ??
    'raw';
  const inStage = possible.filter((d) => buildingStage(d) === stage);
  const stageInfo = BUILD_STAGES.find((s) => s.id === stage);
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
        {discount > 0 ? <Chip>📐 −{discount} % Baukosten</Chip> : null}
        {slotCost !== null ? (
          <Button
            variant="secondary"
            className="ml-auto"
            disabled={game.money < slotCost}
            title="Land erschließen: ein Bauplatz mehr auf dieser Insel"
            onClick={() => sendCommands([{ type: 'buyBuildSlot', islandId: island.id }])}
          >
            🏗️ +1 Bauplatz · {formatMoney(slotCost)}
          </Button>
        ) : null}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={onlySupplied}
          onChange={(e) => setOnlySupplied(e.target.checked)}
          className="accent-sun-400"
        />
        <span>
          Nur Gebäude, deren Rohstoffe es hier gibt
          <span className={`block ${muted}`}>
            {onlySupplied
              ? hidden > 0
                ? `${hidden} ausgeblendet: Ihre Rohstoffe liegen nicht im Lager, der Markt hat sie nicht und kein Gebäude hier stellt sie her.`
                : 'Alle Gebäude lassen sich hier versorgen.'
              : 'Zeigt alles, was hier gebaut werden darf; Rohstoffe müssen dann per Schiff kommen.'}
          </span>
        </span>
      </label>
      {free === 0 ? (
        <p className="rounded-lg bg-sun-400/15 px-3 py-2 text-sm text-sun-400">
          ⚠️ Alle Bauplätze dieser Insel sind belegt.{' '}
          {slotCost !== null
            ? 'Erschließe Land für einen weiteren Bauplatz oder verkaufe ein Gebäude.'
            : 'Verkaufe ein Gebäude, um Platz zu schaffen; mehr Wohlstand bringt weitere Bauplätze.'}
        </p>
      ) : null}
      <div
        role="tablist"
        aria-label="Verarbeitungsstufe"
        className="grid grid-cols-4 gap-1 rounded-2xl bg-sea-950/70 p-1"
      >
        {BUILD_STAGES.map((s) => {
          const selected = s.id === stage;
          const count = possible.filter((d) => buildingStage(d) === s.id).length;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={selected}
              title={s.text}
              onClick={() => setStage(s.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sun-400 ${
                selected ? 'bg-sun-400 text-sea-950 shadow' : 'text-sand-200/70 hover:bg-white/5'
              }`}
            >
              <span aria-hidden className="text-lg leading-none">
                {s.icon}
              </span>
              <span className="text-center leading-tight">
                {s.label} ({count})
              </span>
            </button>
          );
        })}
      </div>
      {stageInfo ? <p className={muted}>{stageInfo.text}.</p> : null}
      {inStage.length === 0 ? (
        <p className={`${card} text-sm text-sand-200/70`}>
          {onlySupplied
            ? 'Hier lässt sich auf dieser Stufe nichts versorgen. Nimm den Haken oben heraus, um alles zu sehen.'
            : 'Auf dieser Stufe gibt es hier nichts zu bauen.'}
        </p>
      ) : null}
      <ul className="grid gap-2 sm:grid-cols-2">
        {inStage.map((def) => {
          const plan = planMaterials(
            island,
            def.materials,
            constructionCost(game, definitions, def.cost),
          );
          const lock = unlockLock(game, def.id, def.requiresRank);
          const atLimit =
            def.maxPerIsland !== undefined &&
            countOnIsland(game, island.id, def.id) >= def.maxPerIsland;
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
              {def.description ? <p className={muted}>{def.description}</p> : null}
              <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <Recipe inputs={def.inputs} outputs={def.outputs} />
                  <Effects def={def} game={game} island={island} />
                </span>
                {def.inputs.length > 0 || def.outputs.length > 0 ? (
                  <span className={muted}>⏱ {formatDuration(def.cycleTicks)}</span>
                ) : null}
              </div>
              {atLimit ? (
                <p className="text-xs text-sun-400">✅ Steht auf dieser Insel schon</p>
              ) : null}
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
                  disabled={
                    free === 0 ||
                    atLimit ||
                    lock !== null ||
                    plan.blocked ||
                    game.money < plan.total
                  }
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
      {stage === 'raw' && elsewhere.length > 0 ? (
        <Card>
          <CardTitle icon="🔒">Braucht ein Vorkommen, das es hier nicht gibt</CardTitle>
          <ul className="space-y-1.5 text-sm">
            {elsewhere.map((d) => {
              const where = Object.values(game.islands).filter(
                (i) => i.deposits.includes(d.id) && isDiscovered(game, i),
              );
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
