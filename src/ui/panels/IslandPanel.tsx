import { weatherAt } from '../../core/index.ts';
import {
  assistedPort,
  hasTug,
  TUG_HANDLING_PERCENT,
  constructionCost,
  hasDryDock,
  hasHeadquarters,
  hasShipyard,
  islandBonus,
  PROSPERITY_LEVELS,
  prosperityLevel,
  prosperityProgress,
  availableBerths,
  berthedShips,
  buildingResaleValue,
  buyPrice,
  contractRemaining,
  freeBuildSlots,
  isStrikeActive,
  portLevelDef,
  portQueue,
  sellPrice,
  hasColdStore,
  currentSeason,
  iceActive,
  isFrozen,
  isNorthern,
  spoilageActive,
  spoilPercent,
  STORAGE_MAX_CAPACITY,
  STORAGE_UPGRADE_STEP,
  storageUpgradeCost,
  WEATHER_PERIOD_TICKS,
  type BuildingStatus,
  type GameState,
  type IslandState,
} from '../../core/index.ts';
import { definitions, scenarios } from '../../data/index.ts';
import { depositIcon, depositResource } from '../../render/deposits.ts';
import { focusIsland, select, sendCommands, setBuildOpen } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Card, CardTitle, Chip, IconButton, Tile } from '../components/Cards.tsx';
import { card, muted } from '../components/cardStyles.ts';
import { ProgressBar } from '../components/Section.tsx';
import { Materials } from '../components/Materials.tsx';
import {
  blueprintName,
  contractBlueprint,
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
import { buildingIcon, goodIcon, portIcon } from '../icons.ts';
import { planMaterials } from '../materials.ts';
import { rankLock } from '../progress.ts';
import { setIslandTab, useIslandTab, type IslandTab } from '../islandTab.ts';

const TRADE_STEP = 10;

/* Shared building blocks: cards, stat tiles, chips and icon buttons in the game's sea style. */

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

function islandBuildings(game: GameState, island: IslandState) {
  return Object.values(game.buildings)
    .filter((b) => b.islandId === island.id)
    .sort((a, b) => a.id.localeCompare(b.id));
}

function dockedShips(game: GameState, island: IslandState) {
  return Object.values(game.ships).filter(
    (s) => s.location.kind === 'docked' && s.location.islandId === island.id,
  );
}

/* Header: description and the island's character at a glance. */

function Header({ game, island }: { game: GameState; island: IslandState }) {
  const description =
    scenarios[game.scenarioId]?.islands.find((i) => i.id === island.id)?.description ??
    island.description;
  const home = game.world.homeIslandId === island.id;
  const icy = iceActive(game) && isNorthern(game, island);
  const frozen = icy && isFrozen(game, definitions, island);
  const iceKept = icy && currentSeason(game) === 'winter' && !frozen;
  return (
    <div className="space-y-2">
      {description ? <p className="text-sm text-sand-200/80 italic">{description}</p> : null}
      <div className="flex flex-wrap gap-1.5">
        {home ? <Chip tone="sun">⚓ Hauptinsel</Chip> : null}
        {frozen ? <Chip tone="sun">🧊 Hafen zugefroren</Chip> : null}
        {iceKept ? <Chip>🧊 Eisbrecher hält den Hafen offen</Chip> : null}
        {icy && !frozen && !iceKept ? <Chip>❄️ Friert im Winter zu</Chip> : null}
        <Chip>
          {weatherIcon[weatherAt(game, island)]}{' '}
          {weatherText[weatherAt(game, island)].split(' (')[0]}
        </Chip>
        {island.deposits.length > 0 ? (
          island.deposits.map((deposit) => (
            <Chip key={deposit} tone="sun">
              <span aria-hidden>{depositIcon(deposit)}</span> {depositResource(deposit)}
            </Chip>
          ))
        ) : (
          <Chip>🌱 Keine Rohstoffe</Chip>
        )}
      </div>
    </div>
  );
}

/* Tabs. */

const TABS: { id: IslandTab; icon: string; label: string }[] = [
  { id: 'overview', icon: '🏝️', label: 'Übersicht' },
  { id: 'storage', icon: '📦', label: 'Lager' },
  { id: 'buildings', icon: '🏭', label: 'Gebäude' },
  { id: 'market', icon: '⚖️', label: 'Markt' },
  { id: 'port', icon: '⚓', label: 'Hafen' },
];

function TabBar({
  active,
  badges,
}: {
  active: IslandTab;
  badges: Partial<Record<IslandTab, number>>;
}) {
  return (
    <div
      role="tablist"
      aria-label="Insel"
      className="grid grid-cols-5 gap-1 rounded-2xl bg-sea-950/70 p-1"
    >
      {TABS.map((tab) => {
        const selected = tab.id === active;
        const badge = badges[tab.id];
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => setIslandTab(tab.id)}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sun-400 ${
              selected ? 'bg-sun-400 text-sea-950 shadow' : 'text-sand-200/70 hover:bg-white/5'
            }`}
          >
            <span aria-hidden className="text-lg leading-none">
              {tab.icon}
            </span>
            {tab.label}
            {badge ? (
              <span className="absolute top-0.5 right-1 min-w-4 rounded-full bg-sun-400 px-1 text-[10px] leading-4 font-bold text-sea-950 ring-2 ring-sea-900">
                {badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/* Overview. */

function Overview({ game, island }: { game: GameState; island: IslandState }) {
  const buildings = islandBuildings(game, island);
  const troubled = buildings.filter(
    (b) => b.status === 'missing_input' || b.status === 'output_blocked',
  );
  const goods = relevantGoods(game, island);
  const fullest = Math.max(0, ...goods.map((g) => island.storage[g] ?? 0));
  const docked = dockedShips(game, island);
  const level = portLevelDef(definitions, island);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Tile
          icon="📦"
          label="Lager (vollste Ware)"
          value={`${fullest} / ${island.storageCapacity}`}
          tone={fullest >= island.storageCapacity ? 'warn' : undefined}
          onClick={() => setIslandTab('storage')}
        />
        <Tile
          icon="🏭"
          label="Gebäude"
          value={`${buildings.length} / ${island.buildSlots}`}
          tone={troubled.length > 0 ? 'warn' : undefined}
          onClick={() => setIslandTab('buildings')}
        />
        <Tile
          icon={portIcon(island.portLevel)}
          label="Hafen"
          value={level.name}
          onClick={() => setIslandTab('port')}
        />
        <Tile
          icon="⛵"
          label="Schiffe im Hafen"
          value={docked.length}
          onClick={() => setIslandTab('port')}
        />
      </div>
      {troubled.length > 0 ? (
        <button
          type="button"
          onClick={() => setIslandTab('buildings')}
          className="flex w-full items-center gap-2 rounded-xl bg-sun-400/15 px-3 py-2 text-left text-xs text-sun-400 hover:bg-sun-400/25"
        >
          <span aria-hidden className="text-base">
            ⚠️
          </span>
          {troubled.length === 1
            ? `${buildingName(troubled[0]?.type ?? '')}: ${buildingStatusText[troubled[0]?.status ?? 'paused']}`
            : `${troubled.length} Gebäude stocken (Rohstoffe fehlen oder Lager voll)`}
        </button>
      ) : null}
      <Prosperity game={game} island={island} />
      <Weather game={game} island={island} />
      <Contracts game={game} island={island} />
    </div>
  );
}

const PROSPERITY_NAMES = ['Dorf', 'Siedlung', 'Kleinstadt', 'Hafenstadt'];

/** Residents and hotels: prosperity level, progress, and what it already brings. */
function Prosperity({ game, island }: { game: GameState; island: IslandState }) {
  const level = prosperityLevel(island);
  const progress = prosperityProgress(island);
  const bonus = islandBonus(game, definitions, island);
  const homes = islandBuildings(game, island).filter(
    (b) => definitions.buildings[b.type]?.growthPerCycle,
  );
  const hasOffice = hasHeadquarters(game, definitions, island.id);
  const yard = hasShipyard(game, definitions, island.id);
  const dock = hasDryDock(game, definitions, island.id);
  if (level === 0 && homes.length === 0 && bonus.price === 0 && !hasOffice && !yard && !dock)
    return null;
  const supplied = homes.filter((b) => b.status === 'producing').length;
  return (
    <Card>
      <CardTitle icon="🌇">Leben auf der Insel</CardTitle>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">{PROSPERITY_NAMES[level] ?? 'Hafenstadt'}</span>
        <span aria-label={`Wohlstand Stufe ${level}`} className="text-xs">
          {'⭐'.repeat(level)}
          <span className="opacity-30 grayscale">
            {'⭐'.repeat(Math.max(0, PROSPERITY_LEVELS.length - 1 - level))}
          </span>
        </span>
      </div>
      {progress ? (
        <div className="mt-2 space-y-1">
          <ProgressBar value={progress.current / progress.next} />
          <p className={muted}>
            🌇 {progress.current} / {progress.next} Wohlstand bis zur nächsten Stufe (+1 Bauplatz)
          </p>
        </div>
      ) : (
        <p className={`mt-1 ${muted}`}>🏆 Höchste Stufe erreicht</p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        {homes.length > 0 ? (
          <Chip tone={supplied < homes.length ? 'sun' : undefined}>
            🏘️ {supplied} / {homes.length} versorgt
          </Chip>
        ) : null}
        {bonus.price > 0 ? <Chip>🏷️ +{bonus.price} % Preise</Chip> : null}
        {bonus.demand > 0 ? <Chip>🛍️ +{bonus.demand} % Nachfrage</Chip> : null}
        {hasOffice ? <Chip>🏢 Reedereikontor</Chip> : null}
        {yard ? <Chip>⚓ Werft</Chip> : null}
        {dock ? <Chip>🛠️ Trockendock</Chip> : null}
      </div>
    </Card>
  );
}

function Weather({ game, island }: { game: GameState; island: IslandState }) {
  const untilNext = WEATHER_PERIOD_TICKS - (game.tick % WEATHER_PERIOD_TICKS);
  const effects = Object.values(game.effects).filter((e) => e.islandId === island.id);
  return (
    <Card>
      <CardTitle icon="🧭">Wetter &amp; Lage</CardTitle>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-3xl" aria-hidden>
            {weatherIcon[weatherAt(game, island)]}
          </span>
          <span className="text-sm">{weatherText[weatherAt(game, island)]}</span>
        </div>
      </div>
      <ol
        className="mt-2 grid grid-cols-4 gap-1.5 text-xs text-sand-200/70"
        aria-label="Vorhersage"
      >
        {island.weather.forecast.map((kind, i) => (
          <li key={i} className="rounded-lg bg-sea-900/80 px-2 py-1 text-center">
            <div className="text-base" aria-label={weatherText[kind]}>
              {weatherIcon[kind]}
            </div>
            in {formatDuration(untilNext + i * WEATHER_PERIOD_TICKS)}
          </li>
        ))}
      </ol>
      {effects.map((effect) => (
        <p key={effect.id} className="mt-2 rounded-lg bg-sun-400/15 px-2 py-1 text-xs text-sun-400">
          📣 {effectText(effect.kind, effect.good)} · noch{' '}
          {formatDuration(effect.endTick - game.tick)}
        </p>
      ))}
    </Card>
  );
}

function Contracts({ game, island }: { game: GameState; island: IslandState }) {
  const active = Object.values(game.contracts).filter(
    (c) => c.status === 'active' && c.islandId === island.id,
  );
  if (active.length === 0) return null;
  return (
    <Card>
      <CardTitle icon="📜" aside={<span className={muted}>{active.length}</span>}>
        Verträge hierher
      </CardTitle>
      <ul className="space-y-2">
        {active.map((c) => (
          <li key={c.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <span aria-hidden>{goodIcon(c.good)}</span>
                {formatNumber(c.delivered)} / {formatNumber(c.amount)} {goodName(c.good)}
              </span>
              <span className="text-sun-400 tabular-nums">
                {contractBlueprint(game, c) === null
                  ? formatMoney(c.reward)
                  : `📐 ${blueprintName(contractBlueprint(game, c) ?? '')}`}
              </span>
            </div>
            <ProgressBar value={c.delivered / c.amount} />
            <div className="flex items-center justify-between gap-2">
              <span className={muted}>⏳ {deadlineText(game, c)}</span>
              <Button
                className="min-h-8 text-xs"
                disabled={(island.storage[c.good] ?? 0) === 0 || contractRemaining(c) === 0}
                onClick={() => sendCommands([{ type: 'deliverContract', contractId: c.id }])}
              >
                📦 Aus Lager liefern
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* Storage. */

function Storage({ game, island }: { game: GameState; island: IslandState }) {
  const goods = relevantGoods(game, island);
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-2">
        {goods.map((good) => {
          const amount = island.storage[good] ?? 0;
          const full = amount >= island.storageCapacity;
          const spoil = spoilPercent(game, definitions, island, good);
          const chilled =
            spoil === 0 &&
            (definitions.goods[good]?.spoilPercentPerDay ?? 0) > 0 &&
            spoilageActive(game) &&
            hasColdStore(game, definitions, island);
          return (
            <li key={good} className="rounded-xl bg-sea-950/60 px-3 py-2">
              <div className="flex items-center gap-2">
                <span aria-hidden className="text-xl leading-none">
                  {goodIcon(good)}
                </span>
                <span className="min-w-0">
                  <span className={`block truncate ${muted}`}>{goodName(good)}</span>
                  <span
                    className={`block font-semibold tabular-nums ${full ? 'text-sun-400' : ''}`}
                  >
                    {formatNumber(amount)}
                  </span>
                </span>
              </div>
              {spoil > 0 && amount > 0 ? (
                <div
                  className="mt-1 text-xs text-sun-400"
                  title="Ein Kühlhaus hält Kühlware frisch"
                >
                  🦠 verdirbt {spoil} % am Tag
                </div>
              ) : null}
              {chilled ? <div className={`mt-1 ${muted}`}>🧊 im Kühlhaus</div> : null}
              <div className="mt-1.5">
                <ProgressBar value={amount / island.storageCapacity} />
              </div>
            </li>
          );
        })}
      </ul>
      <StorageUpgrade game={game} island={island} />
    </div>
  );
}

function StorageUpgrade({ game, island }: { game: GameState; island: IslandState }) {
  const cost = storageUpgradeCost(island.storageCapacity);
  return (
    <Card>
      <CardTitle icon="🏗️" aside={<span className={muted}>{island.storageCapacity} je Ware</span>}>
        Lagerhaus
      </CardTitle>
      {cost === null ? (
        <p className={muted}>Voll ausgebaut ({STORAGE_MAX_CAPACITY} je Ware). 🏆</p>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className={muted}>
            Ausbau auf{' '}
            <strong className="text-sand-100">
              {Math.min(STORAGE_MAX_CAPACITY, island.storageCapacity + STORAGE_UPGRADE_STEP)}
            </strong>{' '}
            je Ware
          </p>
          <Button
            variant="primary"
            disabled={game.money < cost}
            onClick={() => sendCommands([{ type: 'upgradeStorage', islandId: island.id }])}
          >
            🔨 {formatMoney(cost)}
          </Button>
        </div>
      )}
    </Card>
  );
}

/* Buildings. */

const STATUS_STYLE: Record<BuildingStatus, { icon: string; className: string }> = {
  producing: { icon: '✅', className: 'bg-emerald-400/15 text-emerald-300' },
  missing_input: { icon: '⚠️', className: 'bg-sun-400/15 text-sun-400' },
  output_blocked: { icon: '📦', className: 'bg-sun-400/15 text-sun-400' },
  paused: { icon: '⏸️', className: 'bg-white/10 text-sand-200/70' },
  off_season: { icon: '🍂', className: 'bg-white/10 text-sand-200/70' },
};

function Buildings({ game, island }: { game: GameState; island: IslandState }) {
  const buildings = islandBuildings(game, island);
  const free = freeBuildSlots(game, island);
  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {buildings.map((building) => {
          const def = definitions.buildings[building.type];
          const status = STATUS_STYLE[building.status];
          return (
            <li key={building.id} className={`${card} space-y-2`}>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-2xl"
                >
                  {buildingIcon(building.type)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    {buildingName(building.type)}
                  </div>
                  <span
                    className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${status.className}`}
                  >
                    <span aria-hidden>{status.icon}</span>
                    {buildingStatusText[building.status]}
                  </span>
                </div>
                <IconButton
                  icon={building.active ? '⏸️' : '▶️'}
                  label={building.active ? 'Pausieren' : 'Starten'}
                  onClick={() =>
                    sendCommands([
                      {
                        type: 'setBuildingActive',
                        buildingId: building.id,
                        active: !building.active,
                      },
                    ])
                  }
                />
                {def ? (
                  <IconButton
                    icon="💰"
                    danger
                    label={`Verkaufen für ${formatMoney(buildingResaleValue(def.cost))}`}
                    onClick={() => {
                      const price = formatMoney(buildingResaleValue(def.cost));
                      if (
                        confirm(
                          `${buildingName(building.type)} für ${price} verkaufen? Das Gebäude wird abgerissen, der Bauplatz wird frei.`,
                        )
                      )
                        sendCommands([{ type: 'sellBuilding', buildingId: building.id }]);
                    }}
                  />
                ) : null}
              </div>
              {def ? (
                <>
                  <div className={`flex flex-wrap items-center gap-1 ${muted}`}>
                    {def.inputs.map((item) => (
                      <span key={item.good} title={goodName(item.good)}>
                        {item.amount}× {goodIcon(item.good)}
                      </span>
                    ))}
                    {def.inputs.length > 0 ? <span aria-hidden>→</span> : null}
                    {def.outputs.map((item) => (
                      <span key={item.good} title={goodName(item.good)}>
                        {item.amount}× {goodIcon(item.good)}
                      </span>
                    ))}
                    <span className="ml-auto">⏱ {formatDuration(def.cycleTicks)}</span>
                  </div>
                  <ProgressBar value={building.running ? building.progress / def.cycleTicks : 0} />
                </>
              ) : null}
            </li>
          );
        })}
        {Array.from({ length: free }, (_, i) => (
          <li key={`free-${i}`}>
            <button
              type="button"
              onClick={() => setBuildOpen(true)}
              disabled={!island.unlocked}
              className="flex w-full items-center gap-3 rounded-xl border border-dashed border-white/15 p-3 text-left text-xs text-sand-200/70 transition-colors hover:border-sun-400/60 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-sun-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span
                aria-hidden
                className="flex size-11 items-center justify-center rounded-xl bg-white/5 text-2xl"
              >
                🔨
              </span>
              <span className="flex-1">
                <span className="block font-semibold text-sand-100">Freier Bauplatz</span>
                {island.unlocked
                  ? 'Antippen, um ein Gebäude zu wählen'
                  : 'Erst die Insel erschließen'}
              </span>
              <span aria-hidden className="text-lg text-sun-400">
                ➕
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Market. */

function Market({ game, island }: { game: GameState; island: IslandState }) {
  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {Object.entries(island.market).map(([good, market]) => {
          const stock = island.storage[good] ?? 0;
          const sellAmount = Math.min(TRADE_STEP, stock);
          const canBuy = market.stock >= TRADE_STEP && game.money > 0;
          return (
            <li key={good} className={`${card} space-y-2`}>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-2xl"
                >
                  {goodIcon(good)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{goodName(good)}</div>
                  <div className={muted}>📦 {formatNumber(stock)} im Lager</div>
                </div>
                <div className="text-right text-xs tabular-nums">
                  <div title="Das zahlt dir der Markt">
                    <span className="text-sand-200/60">Verkauf </span>
                    <span className="font-semibold text-emerald-300">
                      {formatMoney(sellPrice(market))}
                    </span>
                  </div>
                  <div title="Das zahlst du">
                    <span className="text-sand-200/60">Einkauf </span>
                    <span className="font-semibold text-sand-100">
                      {formatMoney(buyPrice(market))}
                    </span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <Button
                  className="min-h-8 px-2 text-xs"
                  disabled={sellAmount === 0}
                  onClick={() =>
                    sendCommands([
                      { type: 'sellGoods', islandId: island.id, good, amount: sellAmount },
                    ])
                  }
                >
                  💰 {TRADE_STEP} verkaufen
                </Button>
                <Button
                  className="min-h-8 px-2 text-xs"
                  disabled={stock === 0}
                  title="Gesamten Lagerbestand verkaufen"
                  onClick={() =>
                    sendCommands([{ type: 'sellGoods', islandId: island.id, good, amount: stock }])
                  }
                >
                  💰 Alles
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
                  🛒 {TRADE_STEP} kaufen
                </Button>
              </div>
              <SellOrder
                islandId={island.id}
                good={good}
                minPrice={island.sellOrders[good] ?? null}
                suggested={sellPrice(market)}
                basePrice={market.basePrice}
              />
            </li>
          );
        })}
      </ul>
      <p className={`${muted} px-1`}>
        ℹ️ Jede gehandelte Einheit verschiebt den Preis. Der Auto-Verkauf verkauft stündlich aus dem
        Lager, solange der Preis über deinem Mindestpreis liegt; Ware für aktive Verträge bleibt
        liegen.
      </p>
    </div>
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
        className="flex items-center gap-1 text-xs text-sand-200/60 hover:text-sand-100"
        onClick={() => set(Math.round((suggested * 0.9) / 10) * 10)}
      >
        <span aria-hidden>🤖</span>
        <span className="underline">Auto-Verkauf einrichten</span>
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1 rounded-lg bg-sun-400/10 px-2 py-1 text-xs">
      <span className="flex-1 text-sun-400">🤖 Auto-Verkauf ab {formatMoney(minPrice)}</span>
      <IconButton icon="➖" label="Mindestpreis senken" onClick={() => set(minPrice - stepSize)} />
      <IconButton icon="➕" label="Mindestpreis erhöhen" onClick={() => set(minPrice + stepSize)} />
      <IconButton icon="✖️" label="Auto-Verkauf ausschalten" onClick={() => set(null)} />
    </div>
  );
}

/* Port and ships. */

function Port({ game, island }: { game: GameState; island: IslandState }) {
  const level = portLevelDef(definitions, island);
  const next = definitions.ports[island.portLevel + 1];
  const portPlan = next
    ? planMaterials(
        island,
        next.upgradeMaterials,
        constructionCost(game, definitions, next.upgradeCost),
      )
    : null;
  const portLock = next ? rankLock(game, next.requiresRank) : null;
  const queue = portQueue(game, island.id);
  const berthed = berthedShips(game, island.id);
  const strike = isStrikeActive(game, island.id);
  const show3d = useGameStore((s) => s.settings.graphics !== '2d');
  const focused = useGameStore((s) => s.focusIslandId === island.id);
  const levels = Object.keys(definitions.ports).length;
  return (
    <div className="space-y-3">
      <Card>
        <CardTitle icon={portIcon(island.portLevel)}>{level.name}</CardTitle>
        <ol className="mb-3 flex items-center gap-1" aria-label="Ausbaustufen">
          {Array.from({ length: levels }, (_, i) => (
            <li key={i} className="flex flex-1 items-center gap-1">
              <span
                className={`flex size-8 items-center justify-center rounded-full text-sm ${
                  i <= island.portLevel ? 'bg-sun-400 text-sea-950' : 'bg-white/10 grayscale'
                }`}
                title={definitions.ports[i]?.name}
              >
                {portIcon(i)}
              </span>
              {i < levels - 1 ? (
                <span
                  className={`h-0.5 flex-1 rounded ${i < island.portLevel ? 'bg-sun-400' : 'bg-white/10'}`}
                />
              ) : null}
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-3 gap-2">
          <Tile
            icon="🛳️"
            label="Liegeplätze"
            value={`${berthed.length} / ${availableBerths(game, definitions, island)}`}
          />
          <Tile
            icon="⏳"
            label="Warten"
            value={queue.length}
            tone={queue.length ? 'warn' : undefined}
          />
          <Tile
            icon="⚙️"
            label="Umschlag"
            value={`${assistedPort({ state: game, defs: definitions }, island).unitsPerHour}/h`}
          />
        </div>
        <p className={`mt-2 ${muted}`}>
          💸 Liegegeld beim Warten: {formatMoney(level.demurragePerHour)}/h
          {strike ? ' · ✊ Streik: keine Abfertigung' : ''}
        </p>
        {hasTug(game, definitions, island.id) ? (
          <p className="mt-1 text-xs text-sun-400">
            🪢 Ein Schlepper liegt hier: Anlegen geht doppelt so schnell, Umschlag +
            {TUG_HANDLING_PERCENT - 100} %
          </p>
        ) : null}
        {show3d ? (
          <Button className="mt-2 w-full" onClick={() => focusIsland(focused ? null : island.id)}>
            {focused ? '🗺️ Zurück zur Weltkarte' : '🔍 Hafen ansehen'}
          </Button>
        ) : null}
      </Card>
      {next && portPlan ? (
        <Card>
          <CardTitle icon="🏗️">Ausbau: {next.name}</CardTitle>
          <div className="flex items-center justify-between gap-2">
            <p className={muted}>
              🛳️ {next.berths} Liegeplätze · ⚙️ {next.unitsPerHour}/h · Unterhalt{' '}
              {formatMoney(next.upkeepPerDay)}/Tag
            </p>
            <Button
              variant="primary"
              disabled={portLock !== null || portPlan.blocked || game.money < portPlan.total}
              onClick={() =>
                sendCommands([...portPlan.prefix, { type: 'upgradePort', islandId: island.id }])
              }
            >
              🔨 {formatMoney(portPlan.total)}
            </Button>
          </div>
          <div className="mt-2">
            {portLock ? (
              <p className="text-xs text-sun-400">{portLock}</p>
            ) : (
              <Materials island={island} materials={next.upgradeMaterials} plan={portPlan} />
            )}
          </div>
        </Card>
      ) : (
        <p className={`${muted} px-1`}>🏆 Höchste Ausbaustufe erreicht.</p>
      )}
      <Ships game={game} island={island} />
    </div>
  );
}

function Ships({ game, island }: { game: GameState; island: IslandState }) {
  const docked = dockedShips(game, island);
  const home = game.world.homeIslandId === island.id;
  return (
    <Card>
      <CardTitle icon="⛵" aside={<span className={muted}>{docked.length} im Hafen</span>}>
        Schiffe
      </CardTitle>
      {docked.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {docked.map((ship) => (
            <li key={ship.id}>
              <Button
                className="min-h-8 text-xs"
                onClick={() => select({ kind: 'ship', id: ship.id })}
              >
                ⛵ {ship.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={muted}>Kein Schiff im Hafen.</p>
      )}
      <div className="mt-3 border-t border-white/5 pt-2">
        {home ? (
          <p className={muted}>⚓ Hauptinsel: Hier laufen neue Schiffe aus der Werft vom Stapel.</p>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className={muted}>
              Hauptinsel ist {islandName(game, game.world.homeIslandId)}. Neue Schiffe laufen dort
              vom Stapel.
            </p>
            <Button
              className="min-h-8 shrink-0 text-xs"
              onClick={() => sendCommands([{ type: 'setHomeIsland', islandId: island.id }])}
            >
              ⚓ Hauptinsel
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

/* Not yet developed. */

function Locked({ game, island }: { game: GameState; island: IslandState }) {
  return (
    <div className="space-y-3">
      <Header game={game} island={island} />
      <Card className="border-sun-400/30">
        <CardTitle icon="🔒">Noch nicht erschlossen</CardTitle>
        <p className="mb-3 text-sm text-sand-200/70">
          Erschließe die Insel, um hier zu bauen, zu handeln und anzulegen. Die Kosten decken Kai,
          Lagerhaus und Genehmigungen.
        </p>
        <Button
          variant="primary"
          className="w-full"
          disabled={game.money < island.unlockCost}
          onClick={() => sendCommands([{ type: 'unlockIsland', islandId: island.id }])}
        >
          🏝️ Erschließen für {formatMoney(island.unlockCost)}
        </Button>
      </Card>
      {island.deposits.length > 0 ? (
        <Card>
          <CardTitle icon="⛰️">Vorkommen</CardTitle>
          <ul className="space-y-1 text-sm">
            {island.deposits.map((deposit) => (
              <li key={deposit} className="flex items-center gap-2">
                <span aria-hidden>{depositIcon(deposit)}</span>
                {depositResource(deposit)}
                <span className={muted}>für {buildingName(deposit)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <Card>
        <CardTitle icon="⚖️">Markt (Vorschau)</CardTitle>
        <ul className="grid grid-cols-2 gap-2 text-sm">
          {Object.entries(island.market).map(([good, market]) => (
            <li key={good} className="flex items-center gap-2 rounded-lg bg-sea-900/80 px-2 py-1.5">
              <span aria-hidden className="text-lg">
                {goodIcon(good)}
              </span>
              <span>
                <span className={`block ${muted}`}>{goodName(good)}</span>
                <span className="tabular-nums">{formatMoney(sellPrice(market))}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function IslandPanel({ game, island }: { game: GameState; island: IslandState }) {
  const tab = useIslandTab();
  if (!island.unlocked) return <Locked game={game} island={island} />;
  const troubled = islandBuildings(game, island).filter(
    (b) => b.status === 'missing_input' || b.status === 'output_blocked',
  ).length;
  const contracts = Object.values(game.contracts).filter(
    (c) => c.status === 'active' && c.islandId === island.id,
  ).length;
  return (
    <div className="space-y-3">
      <Header game={game} island={island} />
      <TabBar
        active={tab}
        badges={{
          overview: contracts,
          buildings: troubled,
          port: portQueue(game, island.id).length,
        }}
      />
      <div role="tabpanel">
        {tab === 'overview' ? <Overview game={game} island={island} /> : null}
        {tab === 'storage' ? <Storage game={game} island={island} /> : null}
        {tab === 'buildings' ? <Buildings game={game} island={island} /> : null}
        {tab === 'market' ? <Market game={game} island={island} /> : null}
        {tab === 'port' ? <Port game={game} island={island} /> : null}
      </div>
    </div>
  );
}
