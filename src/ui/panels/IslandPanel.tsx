import { Fragment } from 'react';
import {
  availableBerths,
  berthedShips,
  buyPrice,
  contractRemaining,
  freeBuildSlots,
  isStrikeActive,
  portLevelDef,
  portQueue,
  sellPrice,
  WEATHER_PERIOD_TICKS,
  type GameState,
  type IslandState,
} from '../../core/index.ts';
import { definitions, scenarios } from '../../data/index.ts';
import { depositIcon, depositResource } from '../../render/deposits.ts';
import { focusIsland, select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { ProgressBar, Section } from '../components/Section.tsx';
import {
  buildingName,
  buildingStatusText,
  deadlineText,
  effectText,
  formatDuration,
  formatMoney,
  formatNumber,
  goodName,
  islandName,
  weatherIcon,
  weatherText,
} from '../format.ts';

const TRADE_STEP = 10;

/** Goods worth showing for an island: traded, produced, used or stored here. */
function relevantGoods(game: GameState, island: IslandState): string[] {
  const set = new Set<string>(Object.keys(island.market));
  for (const [good, amount] of Object.entries(island.storage)) if (amount > 0) set.add(good);
  for (const b of Object.values(game.buildings)) {
    if (b.islandId !== island.id) continue;
    const def = definitions.buildings[b.type];
    for (const item of [...(def?.inputs ?? []), ...(def?.outputs ?? [])]) set.add(item.good);
  }
  return Object.keys(definitions.goods).filter((g) => set.has(g));
}

function Storage({ game, island }: { game: GameState; island: IslandState }) {
  const goods = relevantGoods(game, island);
  return (
    <Section
      title="Lager"
      aside={
        <span className="text-xs text-sand-200/60">je Ware max. {island.storageCapacity}</span>
      }
    >
      <ul className="grid grid-cols-3 gap-2 text-sm">
        {goods.map((good) => (
          <li key={good} className="rounded-lg bg-sea-950/60 px-2 py-1.5">
            <div className="text-xs text-sand-200/60">{goodName(good)}</div>
            <div className="font-semibold tabular-nums">{island.storage[good] ?? 0}</div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Market({ game, island }: { game: GameState; island: IslandState }) {
  return (
    <Section title="Markt">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-sand-200/60">
          <tr>
            <th className="font-normal">Ware</th>
            <th className="text-right font-normal">Verkauf</th>
            <th className="text-right font-normal">Einkauf</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {Object.entries(island.market).map(([good, market]) => {
            const stock = island.storage[good] ?? 0;
            const sellAmount = Math.min(TRADE_STEP, stock);
            const canBuy = market.stock >= TRADE_STEP && game.money > 0;
            return (
              <Fragment key={good}>
                <tr className="border-t border-white/5">
                  <td className="py-1.5">{goodName(good)}</td>
                  <td className="text-right tabular-nums">{formatMoney(sellPrice(market))}</td>
                  <td className="text-right tabular-nums">{formatMoney(buyPrice(market))}</td>
                  <td className="flex justify-end gap-1 py-1">
                    <Button
                      className="min-h-8 px-2 text-xs"
                      disabled={stock === 0}
                      onClick={() =>
                        sendCommands([
                          { type: 'sellGoods', islandId: island.id, good, amount: stock },
                        ])
                      }
                      title="Gesamten Lagerbestand verkaufen"
                    >
                      Alles verk.
                    </Button>
                    <Button
                      className="min-h-8 px-2 text-xs"
                      disabled={sellAmount === 0}
                      onClick={() =>
                        sendCommands([
                          { type: 'sellGoods', islandId: island.id, good, amount: sellAmount },
                        ])
                      }
                    >
                      −{TRADE_STEP}
                    </Button>
                    <Button
                      className="min-h-8 px-2 text-xs"
                      disabled={!canBuy}
                      onClick={() =>
                        sendCommands([
                          { type: 'buyGoods', islandId: island.id, good, amount: TRADE_STEP },
                        ])
                      }
                    >
                      +{TRADE_STEP}
                    </Button>
                  </td>
                </tr>
                <tr>
                  <td colSpan={4} className="pb-1.5">
                    <SellOrder
                      islandId={island.id}
                      good={good}
                      minPrice={island.sellOrders[good] ?? null}
                      suggested={sellPrice(market)}
                      basePrice={market.basePrice}
                    />
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs text-sand-200/50">
        Verkauf: was der Markt dir zahlt. Einkauf: was du zahlst. Jede gehandelte Einheit verschiebt
        den Preis. Auto-Verkauf verkauft stündlich aus dem Lager, solange der Preis über deinem
        Mindestpreis liegt; Ware für aktive Verträge bleibt liegen.
      </p>
    </Section>
  );
}

function SellOrder({
  islandId,
  good,
  minPrice,
  suggested,
  basePrice,
}: {
  islandId: string;
  good: string;
  minPrice: number | null;
  suggested: number;
  basePrice: number;
}) {
  const stepSize = Math.max(10, Math.round(basePrice / 20 / 10) * 10);
  const set = (value: number | null) =>
    sendCommands([
      {
        type: 'setSellOrder',
        islandId,
        good,
        minPrice: value === null ? null : Math.max(1, value),
      },
    ]);
  if (minPrice === null) {
    return (
      <button
        type="button"
        className="text-xs text-sand-200/60 underline hover:text-sand-100"
        onClick={() => set(Math.round((suggested * 0.9) / 10) * 10)}
      >
        Auto-Verkauf einrichten
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1 text-xs">
      <span className="text-sun-400">Auto-Verkauf ab {formatMoney(minPrice)}</span>
      <Button
        className="min-h-7 px-2 text-xs"
        aria-label="Mindestpreis senken"
        onClick={() => set(minPrice - stepSize)}
      >
        −
      </Button>
      <Button
        className="min-h-7 px-2 text-xs"
        aria-label="Mindestpreis erhöhen"
        onClick={() => set(minPrice + stepSize)}
      >
        +
      </Button>
      <Button variant="ghost" className="min-h-7 px-2 text-xs" onClick={() => set(null)}>
        Aus
      </Button>
    </div>
  );
}

function Buildings({ game, island }: { game: GameState; island: IslandState }) {
  const buildings = Object.values(game.buildings).filter((b) => b.islandId === island.id);
  return (
    <Section
      title="Gebäude"
      aside={
        <span className="text-xs text-sand-200/60">
          {freeBuildSlots(game, island)} von {island.buildSlots} Plätzen frei
        </span>
      }
    >
      {buildings.length === 0 ? (
        <p className="text-sm text-sand-200/60">Noch keine Gebäude.</p>
      ) : null}
      <ul className="space-y-2">
        {buildings.map((building) => {
          const def = definitions.buildings[building.type];
          const warn = building.status === 'missing_input' || building.status === 'output_blocked';
          return (
            <li key={building.id} className="space-y-1 rounded-lg bg-sea-950/60 p-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">{buildingName(building.type)}</div>
                  <div className={`text-xs ${warn ? 'text-sun-400' : 'text-sand-200/60'}`}>
                    {buildingStatusText[building.status]}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  className="min-h-8 text-xs"
                  onClick={() =>
                    sendCommands([
                      {
                        type: 'setBuildingActive',
                        buildingId: building.id,
                        active: !building.active,
                      },
                    ])
                  }
                >
                  {building.active ? 'Pausieren' : 'Starten'}
                </Button>
              </div>
              {def ? (
                <ProgressBar value={building.running ? building.progress / def.cycleTicks : 0} />
              ) : null}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function recipe(
  inputs: readonly { good: string; amount: number }[],
  outputs: readonly { good: string; amount: number }[],
): string {
  const list = (items: readonly { good: string; amount: number }[]) =>
    items.map((i) => `${i.amount} ${goodName(i.good)}`).join(' + ');
  return inputs.length ? `${list(inputs)} → ${list(outputs)}` : `→ ${list(outputs)}`;
}

function Build({ game, island }: { game: GameState; island: IslandState }) {
  const free = freeBuildSlots(game, island);
  const all = Object.values(definitions.buildings);
  const possible = all.filter((d) => !d.requiresDeposit || island.deposits.includes(d.id));
  const elsewhere = all.filter((d) => d.requiresDeposit && !island.deposits.includes(d.id));
  return (
    <Section title="Bauen">
      <ul className="space-y-2">
        {possible.map((def) => (
          <li key={def.id} className="flex items-center justify-between gap-2 text-sm">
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
                {recipe(def.inputs, def.outputs)} · Unterhalt {formatMoney(def.upkeepPerDay)}/Tag
              </div>
            </div>
            <Button
              disabled={free === 0 || game.money < def.cost}
              onClick={() =>
                sendCommands([{ type: 'buildBuilding', islandId: island.id, buildingType: def.id }])
              }
            >
              {formatMoney(def.cost)}
            </Button>
          </li>
        ))}
      </ul>
      {elsewhere.length > 0 ? (
        <div className="space-y-1 text-xs text-sand-200/60">
          <div>Braucht ein Vorkommen, das es hier nicht gibt:</div>
          <ul className="space-y-0.5">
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
                            onClick={() => focusIsland(i.id)}
                          >
                            {i.name}
                          </button>
                        </Fragment>
                      ))}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </Section>
  );
}

function Harbor({ game, island }: { game: GameState; island: IslandState }) {
  const docked = Object.values(game.ships).filter(
    (s) => s.location.kind === 'docked' && s.location.islandId === island.id,
  );
  return (
    <Section title="Schiffe">
      {docked.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {docked.map((ship) => (
            <li key={ship.id}>
              <Button variant="ghost" onClick={() => select({ kind: 'ship', id: ship.id })}>
                ⛵ {ship.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-sand-200/60">Kein Schiff im Hafen.</p>
      )}
      {game.world.homeIslandId === island.id ? (
        <p className="text-xs text-sand-200/60">
          ⚓ Hauptinsel: Hier laufen neue Schiffe aus der Werft vom Stapel.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sea-950/60 p-2">
          <p className="text-xs text-sand-200/60">
            Hauptinsel ist {islandName(game, game.world.homeIslandId)}. Neue Schiffe laufen dort vom
            Stapel; große Schiffe brauchen dort den passenden Hafen.
          </p>
          <Button
            className="min-h-8 text-xs"
            onClick={() => sendCommands([{ type: 'setHomeIsland', islandId: island.id }])}
          >
            ⚓ Zur Hauptinsel machen
          </Button>
        </div>
      )}
    </Section>
  );
}

function Weather({ game, island }: { game: GameState; island: IslandState }) {
  const untilNext = WEATHER_PERIOD_TICKS - (game.tick % WEATHER_PERIOD_TICKS);
  const effects = Object.values(game.effects).filter((e) => e.islandId === island.id);
  return (
    <Section title="Wetter & Lage">
      <div className="flex items-center gap-3 text-sm">
        <span className="text-2xl" aria-hidden>
          {weatherIcon[island.weather.current]}
        </span>
        <span>{weatherText[island.weather.current]}</span>
      </div>
      <ol className="flex gap-2 text-xs text-sand-200/70" aria-label="Vorhersage">
        {island.weather.forecast.map((kind, i) => (
          <li key={i} className="rounded-md bg-sea-950/60 px-2 py-1 text-center">
            <div className="text-base" aria-label={weatherText[kind]}>
              {weatherIcon[kind]}
            </div>
            in {formatDuration(untilNext + i * WEATHER_PERIOD_TICKS)}
          </li>
        ))}
      </ol>
      {effects.map((effect) => (
        <p key={effect.id} className="rounded-md bg-sun-400/15 px-2 py-1 text-xs text-sun-400">
          {effectText(effect.kind, effect.good)} · noch {formatDuration(effect.endTick - game.tick)}
        </p>
      ))}
    </Section>
  );
}

function Port({ game, island }: { game: GameState; island: IslandState }) {
  const level = portLevelDef(definitions, island);
  const next = definitions.ports[island.portLevel + 1];
  const queue = portQueue(game, island.id);
  const berthed = berthedShips(game, island.id);
  const strike = isStrikeActive(game, island.id);
  const show3d = useGameStore((s) => s.settings.graphics !== '2d');
  const focused = useGameStore((s) => s.focusIslandId === island.id);
  return (
    <Section title="Hafen" aside={<span className="text-xs text-sand-200/60">{level.name}</span>}>
      {show3d ? (
        <Button onClick={() => focusIsland(focused ? null : island.id)}>
          {focused ? '← Zurück zur Weltkarte' : 'Hafen ansehen'}
        </Button>
      ) : null}
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div className="rounded-lg bg-sea-950/60 px-2 py-1.5">
          <div className="text-xs text-sand-200/60">Liegeplätze</div>
          <div className="font-semibold tabular-nums">
            {berthed.length} / {availableBerths(game, definitions, island)}
          </div>
        </div>
        <div className="rounded-lg bg-sea-950/60 px-2 py-1.5">
          <div className="text-xs text-sand-200/60">Warteschlange</div>
          <div className={`font-semibold tabular-nums ${queue.length ? 'text-sun-400' : ''}`}>
            {queue.length}
          </div>
        </div>
        <div className="rounded-lg bg-sea-950/60 px-2 py-1.5">
          <div className="text-xs text-sand-200/60">Umschlag</div>
          <div className="font-semibold tabular-nums">{level.unitsPerHour}/h</div>
        </div>
      </div>
      <p className="text-xs text-sand-200/60">
        Liegegeld beim Warten: {formatMoney(level.demurragePerHour)}/h
        {strike ? ' · Streik: keine Abfertigung' : ''}
      </p>
      {next ? (
        <div className="flex items-center justify-between gap-2 text-sm">
          <div>
            <div className="font-medium">Ausbau: {next.name}</div>
            <div className="text-xs text-sand-200/60">
              {next.berths} Liegeplätze · {next.unitsPerHour}/h · Unterhalt{' '}
              {formatMoney(next.upkeepPerDay)}/Tag
            </div>
          </div>
          <Button
            disabled={game.money < next.upgradeCost}
            onClick={() => sendCommands([{ type: 'upgradePort', islandId: island.id }])}
          >
            {formatMoney(next.upgradeCost)}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-sand-200/60">Höchste Ausbaustufe erreicht.</p>
      )}
    </Section>
  );
}

function Contracts({ game, island }: { game: GameState; island: IslandState }) {
  const active = Object.values(game.contracts).filter(
    (c) => c.status === 'active' && c.islandId === island.id,
  );
  if (active.length === 0) return null;
  return (
    <Section title="Aktive Verträge hierher">
      <ul className="space-y-2">
        {active.map((c) => (
          <li
            key={c.id}
            className="flex items-center justify-between gap-2 rounded-lg bg-sea-950/60 p-2 text-sm"
          >
            <div>
              <div className="font-medium">
                {formatNumber(c.delivered)} / {formatNumber(c.amount)} {goodName(c.good)}
              </div>
              <div className="text-xs text-sand-200/60">
                {deadlineText(game, c)} · {formatMoney(c.reward)}
              </div>
            </div>
            <Button
              disabled={(island.storage[c.good] ?? 0) === 0 || contractRemaining(c) === 0}
              onClick={() => sendCommands([{ type: 'deliverContract', contractId: c.id }])}
            >
              Aus Lager liefern
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Intro({ island }: { island: IslandState }) {
  const description = scenarios[useGameStore.getState().game?.scenarioId ?? '']?.islands.find(
    (i) => i.id === island.id,
  )?.description;
  return (
    <>
      {description ? <p className="text-sm text-sand-200/80">{description}</p> : null}
      <Section title="Vorkommen">
        {island.deposits.length === 0 ? (
          <p className="text-sm text-sand-200/60">
            Keine Rohstoffe. Hier lohnen sich Farmen und Weiterverarbeitung.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {island.deposits.map((deposit) => (
              <li
                key={deposit}
                className="flex items-center gap-2 rounded-lg border border-sun-400/40 bg-sun-400/10 px-3 py-1.5"
              >
                <span className="text-xl" aria-hidden>
                  {depositIcon(deposit)}
                </span>
                <span>
                  <span className="block text-sm font-semibold">{depositResource(deposit)}</span>
                  <span className="block text-xs text-sand-200/60">
                    für {buildingName(deposit)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

function Locked({ game, island }: { game: GameState; island: IslandState }) {
  return (
    <div className="space-y-5">
      <Intro island={island} />
      <Section title="Noch nicht erschlossen">
        <p className="text-sm text-sand-200/70">
          Erschließe die Insel, um hier zu bauen, zu handeln und anzulegen. Die Kosten decken Kai,
          Lagerhaus und Genehmigungen.
        </p>
        <Button
          variant="primary"
          disabled={game.money < island.unlockCost}
          onClick={() => sendCommands([{ type: 'unlockIsland', islandId: island.id }])}
        >
          Erschließen für {formatMoney(island.unlockCost)}
        </Button>
      </Section>
      <Section title="Markt (Vorschau)">
        <ul className="grid grid-cols-2 gap-2 text-sm">
          {Object.entries(island.market).map(([good, market]) => (
            <li key={good} className="rounded-lg bg-sea-950/60 px-2 py-1.5">
              <div className="text-xs text-sand-200/60">{goodName(good)}</div>
              <div className="tabular-nums">{formatMoney(sellPrice(market))}</div>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export function IslandPanel({ game, island }: { game: GameState; island: IslandState }) {
  if (!island.unlocked) return <Locked game={game} island={island} />;
  return (
    <div className="space-y-5">
      <Intro island={island} />
      <Weather game={game} island={island} />
      <Contracts game={game} island={island} />
      <Storage game={game} island={island} />
      <Buildings game={game} island={island} />
      <Market game={game} island={island} />
      <Build game={game} island={island} />
      <Port game={game} island={island} />
      <Harbor game={game} island={island} />
    </div>
  );
}
