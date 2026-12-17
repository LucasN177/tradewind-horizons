import {
  contractDeadline,
  dayOf,
  hasBlueprint,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type CaptainTrait,
  type BuildingStatus,
  type ContractState,
  type EffectKind,
  type PortStatus,
  type WeatherKind,
  type GameEvent,
  type GameState,
  type GoalDef,
  type LossReason,
  type RejectionReason,
  type Season,
} from '../core/index.ts';
import { definitions } from '../data/index.ts';

/** "Frist in …" for an active contract, or "ohne Frist" when deadlines are off. */
export function deadlineText(game: GameState, contract: ContractState): string {
  const deadline = contractDeadline(game, contract);
  return deadline === null ? 'ohne Frist' : `Frist in ${formatDuration(deadline - game.tick)}`;
}

const moneyFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const numberFormat = new Intl.NumberFormat('de-DE');
const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });

export const formatMoney = (cents: number): string => moneyFormat.format(cents / 100);
export const formatNumber = (value: number): string => numberFormat.format(value);
export const formatDate = (ms: number): string => dateFormat.format(ms);

export function formatClock(tick: number): string {
  const minutes = tick % TICKS_PER_DAY;
  const hh = String(Math.floor(minutes / TICKS_PER_HOUR)).padStart(2, '0');
  const mm = String(minutes % TICKS_PER_HOUR).padStart(2, '0');
  return `Tag ${dayOf(tick) + 1}, ${hh}:${mm}`;
}

export function formatDuration(ticks: number): string {
  const hours = Math.round(ticks / TICKS_PER_HOUR);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest ? `${days} T ${rest} h` : `${days} T`;
}

export const goodName = (id: string): string => definitions.goods[id]?.name ?? id;
export const refitName = (id: string): string => definitions.refits?.[id]?.name ?? id;

export const traitText: Record<CaptainTrait, { name: string; effect: string }> = {
  thrifty: { name: 'Sparsam', effect: '15 % weniger Treibstoff' },
  swift: { name: 'Draufgänger', effect: '8 % schneller' },
  careful: { name: 'Sorgfältig', effect: '40 % weniger Verschleiß' },
  stormproof: { name: 'Sturmerprobt', effect: 'läuft auch im Sturm aus' },
  quickhands: { name: 'Schnelllader', effect: 'lädt mit 40 Einheiten pro Stunde' },
};
export const buildingName = (id: string): string => definitions.buildings[id]?.name ?? id;
/** Name of the ship or building a blueprint is for. */
export const blueprintName = (id: string): string =>
  definitions.ships[id]?.name ??
  definitions.buildings[id]?.name ??
  definitions.refits?.[id]?.name ??
  id;

/** The blueprint a contract still pays with, or null when it pays money. */
export function contractBlueprint(game: GameState, contract: ContractState): string | null {
  const id = contract.blueprint;
  return id !== undefined && !hasBlueprint(game, definitions, id) ? id : null;
}
/** "2 Getreide → 1 Mehl", or "→ 3 Rundholz" without inputs. */
export function recipe(
  inputs: readonly { good: string; amount: number }[],
  outputs: readonly { good: string; amount: number }[],
): string {
  const list = (items: readonly { good: string; amount: number }[]) =>
    items.map((i) => `${i.amount} ${goodName(i.good)}`).join(' + ');
  return inputs.length ? `${list(inputs)} → ${list(outputs)}` : `→ ${list(outputs)}`;
}

export const shipTypeName = (id: string): string => definitions.ships[id]?.name ?? id;
export const islandName = (state: GameState, id: string): string => state.islands[id]?.name ?? id;

export const buildingStatusText: Record<BuildingStatus, string> = {
  producing: 'Produziert',
  missing_input: 'Rohstoffe fehlen',
  output_blocked: 'Lager voll',
  paused: 'Pausiert',
  off_season: 'Keine Erntezeit',
};

export const seasonName: Record<Season, string> = {
  spring: 'Frühling',
  summer: 'Sommer',
  autumn: 'Herbst',
  winter: 'Winter',
};

export const seasonIcon: Record<Season, string> = {
  spring: '🌸',
  summer: '☀️',
  autumn: '🍂',
  winter: '❄️',
};

/** "Sommer und Herbst": the seasons in which a table is above zero. */
export function harvestSeasons(table: Readonly<Record<Season, number>>): string {
  const names = (Object.keys(seasonName) as Season[])
    .filter((s) => table[s] > 0)
    .map((s) => seasonName[s]);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`
    : (names[0] ?? '');
}

export const reasonText: Record<RejectionReason, string> = {
  unknown_island: 'Unbekannte Insel',
  unknown_building: 'Unbekanntes Gebäude',
  unknown_building_type: 'Unbekannter Gebäudetyp',
  unknown_ship: 'Unbekanntes Schiff',
  unknown_ship_type: 'Unbekannter Schiffstyp',
  unknown_route: 'Unbekannte Route',
  unknown_good: 'Unbekannte Ware',
  not_traded_here: 'Wird hier nicht gehandelt',
  invalid_amount: 'Ungültige Menge',
  insufficient_funds: 'Nicht genug Geld',
  missing_materials: 'Baumaterial fehlt im Lager der Insel',
  rank_too_low: 'Dafür braucht die Reederei mehr Ansehen',
  limit_reached: 'Davon steht auf dieser Insel schon eins',
  not_a_shipyard: 'Dort gibt es keine Werft',
  insufficient_goods: 'Nicht genug Ware',
  insufficient_storage: 'Nicht genug Lagerplatz',
  no_free_slot: 'Kein freier Bauplatz',
  invalid_route: 'Route ungültig (mind. 2 Stopps, keine zwei gleichen Inseln hintereinander)',
  max_level: 'Höchste Ausbaustufe erreicht',
  not_docked: 'Schiff ist nicht im Hafen',
  nothing_to_repair: 'Schiff ist bereits in Bestzustand',
  unknown_contract: 'Unbekannter Vertrag',
  contract_not_offered: 'Vertrag ist kein offenes Angebot mehr',
  contract_not_active: 'Vertrag ist nicht aktiv',
  island_locked: 'Insel ist noch nicht erschlossen',
  already_unlocked: 'Insel ist bereits erschlossen',
  no_deposit: 'Kein passendes Vorkommen auf dieser Insel',
  port_too_small: 'Hafen zu klein für dieses Schiff',
  needs_reefer: 'Kühlware braucht ein Kühlschiff',
  bulk_only: 'Der Massengutfrachter nimmt nur Schüttgut',
  no_cargo: 'Dieses Schiff transportiert keine Waren',
  invalid_target: 'Dorthin kann das Schiff nicht fahren',
  storm: 'Im Sturm läuft kein Schiff aus',
  undiscovered: 'Die Insel liegt noch im Nebel – erkunde sie zuerst mit einem Schiff',
  no_blueprint: 'Dafür fehlt der Reederei noch der Bauplan',
  feature_off: 'Dieser Inhalt ist in diesem Spiel ausgeschaltet',
  unknown_refit: 'Unbekannte Nachrüstung',
  no_refit_slot: 'Alle Plätze für Nachrüstungen sind belegt',
  already_fitted: 'Das Schiff hat diese Nachrüstung schon',
  not_fitted: 'Das Schiff hat diese Nachrüstung nicht',
  no_dry_dock: 'Auf dieser Insel gibt es kein Trockendock',
  in_dry_dock: 'Das Schiff liegt gerade im Trockendock',
  disabled: 'Das Schiff ist havariert und wartet auf einen Schlepper oder die Seenotrettung',
  frozen: 'Der Hafen ist zugefroren – ein Eisbrecher hält ihn offen',
  not_near_port: 'Kein Hafen in der Nähe',
  game_over: 'Spiel ist beendet',
  not_won: 'Nur nach gewonnener Kampagne möglich',
  invalid_name: 'Name muss 1 bis 24 Zeichen lang sein',
  name_taken: 'Der Name ist schon vergeben',
};

export const lossText: Record<LossReason, string> = {
  bankrupt: 'Bankrott: sieben Tage in Folge im Minus.',
  time_up: 'Die Zeit ist abgelaufen, bevor alle Ziele erreicht waren.',
};

/** Short label for a goal, e.g. "Kontostand 20.000 €". */
export function goalLabel(goal: GoalDef): string {
  switch (goal.kind) {
    case 'money':
      return `Kontostand ${formatMoney(goal.amount)}`;
    case 'portLevel':
      return `Hafen ausgebaut: ${definitions.ports[goal.level]?.name ?? goal.level}`;
    case 'ownShip':
      return `Eigenes Schiff: ${shipTypeName(goal.shipType)}`;
    case 'contracts':
      return `${goal.count} Verträge erfüllt`;
    case 'islands':
      return `${goal.count} Inseln erschlossen`;
    case 'building':
      return `${goal.count}× ${buildingName(goal.buildingType)}`;
  }
}

export const weatherIcon: Record<WeatherKind, string> = { calm: '☀️', windy: '💨', storm: '⛈️' };
export const weatherText: Record<WeatherKind, string> = {
  calm: 'Ruhig',
  windy: 'Windig (+25 % Fahrzeit)',
  storm: 'Sturm (kein Auslaufen)',
};

export const portStatusText: Record<PortStatus, string> = {
  idle: 'Liegt vor Anker',
  queued: 'Wartet auf freien Liegeplatz',
  berthed: 'Wird abgefertigt',
  stormbound: 'Wartet wegen Sturm',
  icebound: 'Wartet wegen Eis',
};

export function effectText(kind: EffectKind, good: string | null): string {
  return kind === 'demandBoom'
    ? `Nachfrageboom: ${goodName(good ?? '')}`
    : 'Hafenstreik: keine Abfertigung';
}

const SEASON_HINT: Record<Season, string> = {
  spring: ': Felder wachsen wieder',
  summer: ': Obsternte, Saft ist gefragt, Kühlware verdirbt schneller',
  autumn: ': Obsternte, mehr Stürme',
  winter: ': keine Obsternte, Kohle und Kleidung gefragt, mehr Stürme',
};

const blueprintSourceText: Record<'wreck' | 'contract' | 'milestone', string> = {
  wreck: ' im Wrack',
  contract: ' als Vertragslohn',
  milestone: ' fürs Etappenziel',
};

/** Human-readable text for the event log; null hides the event. */
export function describeEvent(state: GameState, event: GameEvent): string | null {
  const contractLabel = (id: string) => {
    const c = state.contracts[id];
    return c ? `${c.amount} ${goodName(c.good)} → ${islandName(state, c.islandId)}` : 'Vertrag';
  };
  const shipName = (id: string) => state.ships[id]?.name ?? id;
  const islandList = (ids: readonly string[]) => ids.map((id) => islandName(state, id)).join(', ');
  switch (event.type) {
    case 'commandRejected':
      return `Abgelehnt: ${reasonText[event.reason]}`;
    case 'buildingBuilt':
      return `${buildingName(event.buildingType)} gebaut (${formatMoney(event.cost)})`;
    case 'shipBought':
      return `${shipName(event.shipId)} gekauft (${formatMoney(event.cost)})`;
    case 'routeCreated':
      return `Route „${state.routes[event.routeId]?.name ?? event.routeId}" angelegt`;
    case 'routeDeleted':
      return `Route „${event.name}" gelöscht${event.ships ? ` · ${event.ships} ${event.ships === 1 ? 'Schiff wartet' : 'Schiffe warten'} auf neue Befehle` : ''}`;
    case 'shipSold':
      return `${event.name} verkauft: +${formatMoney(event.price)}${event.lostCargo ? ` · ${formatNumber(event.lostCargo)} Einheiten Ladung passten nicht ins Lager` : ''}`;
    case 'buildingSold':
      return `${buildingName(event.buildingType)} auf ${islandName(state, event.islandId)} verkauft: +${formatMoney(event.price)}`;
    case 'routeAssigned':
      return event.routeId
        ? `${shipName(event.shipId)} fährt jetzt „${state.routes[event.routeId]?.name ?? ''}"`
        : `${shipName(event.shipId)} hat keine Route mehr`;
    case 'shipDeparted':
      return `${shipName(event.shipId)} legt ab nach ${islandName(state, event.toIslandId)}${event.windy ? ' (Wind)' : ''}${event.fuelCost ? ` · Treibstoff −${formatMoney(event.fuelCost)}` : ''}`;
    case 'shipCourseSet':
      return `${shipName(event.shipId)} nimmt Kurs auf ${event.toIslandId ? islandName(state, event.toIslandId) : 'die offene See'}${event.windy ? ' (Wind)' : ''}`;
    case 'shipAnchored':
      return `${shipName(event.shipId)} ankert auf See`;
    case 'cargoTransferred':
      return `${shipName(event.shipId)}: ${event.amount} ${goodName(event.good)} ${event.direction === 'load' ? 'geladen' : 'ins Lager entladen'} (${islandName(state, event.islandId)})`;
    case 'shipArrived':
      return `${shipName(event.shipId)} erreicht ${islandName(state, event.islandId)}`;
    case 'faresCollected':
      return `🎟️ ${shipName(event.shipId)}: ${formatNumber(event.passengers)} Fahrgäste nach ${islandName(state, event.islandId)}, +${formatMoney(event.amount)}`;
    case 'goodsSold':
      return `${formatNumber(event.amount)} ${goodName(event.good)} verkauft: +${formatMoney(event.revenue)}`;
    case 'goodsBought':
      return `${formatNumber(event.amount)} ${goodName(event.good)} gekauft: −${formatMoney(event.cost)}`;
    case 'upkeepPaid':
      return `Unterhalt bezahlt: −${formatMoney(event.amount)}`;
    case 'portUpgraded':
      return `Hafen ${islandName(state, event.islandId)} ausgebaut (${formatMoney(event.cost)})`;
    case 'buildSlotBought':
      return `🏗️ Land auf ${islandName(state, event.islandId)} erschlossen: jetzt ${event.slots} Bauplätze (${formatMoney(event.cost)})`;
    case 'storageUpgraded':
      return `Lager ${islandName(state, event.islandId)} ausgebaut: ${event.capacity} je Ware (${formatMoney(event.cost)})`;
    case 'demurragePaid':
      return `Liegegeld für ${shipName(event.shipId)}: −${formatMoney(event.amount)}`;
    case 'shipStormbound':
      return `${shipName(event.shipId)} wartet wegen Sturm in ${islandName(state, event.islandId)}`;
    case 'stormStarted':
      return `Sturm über ${islandName(state, event.islandId)}`;
    case 'seasonChanged':
      return `${seasonIcon[event.season]} Der ${seasonName[event.season]} beginnt${SEASON_HINT[event.season]}`;
    case 'overhaulStarted':
      return `🛠️ ${shipName(event.shipId)} liegt einen Tag im Trockendock von ${islandName(state, event.islandId)} (−${formatMoney(event.cost)})`;
    case 'shipOverhauled':
      return `✨ ${shipName(event.shipId)} ist generalüberholt und wie neu`;
    case 'hurricaneForecast':
      return `🌀 Hurrikanwarnung: In ${event.hours} Stunden zieht ein Hurrikan übers Meer. Die Seekarte zeigt seine Bahn`;
    case 'hurricaneArrived':
      return `🌀 Der Hurrikan erreicht ${islandList(event.islandIds)}: Dort läuft kein Schiff aus`;
    case 'shipDisabled':
      return `🆘 ${shipName(event.shipId)} ist im Sturm havariert und treibt auf See. Ein Schlepper kann es holen, sonst schleppt die Seenotrettung es ab`;
    case 'shipTowed':
      return `🪝 ${shipName(event.tugId)} hat ${shipName(event.shipId)} wieder flottgemacht`;
    case 'shipRescued':
      return `🆘 Die Seenotrettung hat ${shipName(event.shipId)} nach ${islandName(state, event.islandId)} geschleppt (−${formatMoney(event.cost)})`;
    case 'captainHired':
      return `🧑‍✈️ ${event.name} führt jetzt die ${shipName(event.shipId)} (−${formatMoney(event.cost)})`;
    case 'captainPromoted':
      return `🎖️ ${event.name} (${shipName(event.shipId)}) ist jetzt Kapitän Stufe ${event.level}`;
    case 'refitInstalled':
      return `🛠️ ${shipName(event.shipId)}: ${refitName(event.refit)} eingebaut (−${formatMoney(event.cost)})`;
    case 'islandDiscovered':
      return `🔭 ${shipName(event.shipId)} hat ${islandName(state, event.islandId)} entdeckt`;
    case 'findAppeared':
      return event.kind === 'wreck'
        ? '🛳️ Ein Wrack wurde gesichtet: Auf der Seekarte markiert, ein Bergungsschiff kann es heben'
        : '📦 Treibgut gesichtet: Ein Schiff, das vorbeifährt, fischt es auf';
    case 'flotsamCollected':
      return `📦 ${shipName(event.shipId)} hat Treibgut aufgefischt: +${formatMoney(event.amount)}`;
    case 'wreckSalvaged':
      return `🛳️ ${shipName(event.shipId)} hat ein Wrack gehoben: +${formatMoney(event.amount)}${event.goods.map((g) => `, ${formatNumber(g.amount)} ${goodName(g.good)}`).join('')}`;
    case 'iceWarning':
      return `❄️ In ${event.days} Tagen frieren die Häfen von ${islandList(event.islandIds)} zu. Ein Eisbrecher hält sie offen`;
    case 'portsFrozen':
      return `🧊 Zugefroren: ${islandList(event.islandIds)}. Schiffe warten bis zum Frühling, außer ein Eisbrecher liegt dort`;
    case 'portsThawed':
      return `🌊 Das Eis ist geschmolzen: ${islandList(event.islandIds)} sind wieder offen`;
    case 'shipIcebound':
      return `🧊 ${shipName(event.shipId)} wartet: Der Hafen von ${islandName(state, event.islandId)} ist zugefroren`;
    case 'goodsSpoiled':
      return `🦠 ${islandName(state, event.islandId)}: ${event.lost.map((l) => `${formatNumber(l.amount)} ${goodName(l.good)}`).join(', ')} verdorben. Ein Kühlhaus hält Kühlware frisch`;
    case 'shipRaided':
      return event.ransom > 0
        ? `☠️ Piraten haben ${shipName(event.shipId)} geentert: ${formatMoney(event.ransom)} Lösegeld`
        : `☠️ Piraten haben ${shipName(event.shipId)} geentert und ${event.lost.map((l) => `${formatNumber(l.amount)} ${goodName(l.good)}`).join(', ')} geraubt`;
    case 'pirateZoneAppeared':
      return '☠️ Neue Piraten gesichtet: Auf der Seekarte rot markiert';
    case 'pirateZoneCleared':
      return '⚓ Ein Piratennest ist vertrieben';
    case 'shipBrokeDown':
      return `Motorschaden: ${shipName(event.shipId)} kommt nur langsam voran`;
    case 'homeIslandChanged':
      return `Neue Hauptinsel: ${islandName(state, event.islandId)}. Neue Schiffe laufen dort vom Stapel`;
    case 'shipRepaired':
      return `${shipName(event.shipId)} ${event.auto ? 'automatisch ' : ''}repariert (${formatMoney(event.cost)})`;
    case 'contractOffered':
      return `Neues Vertragsangebot: ${contractLabel(event.contractId)}`;
    case 'contractOfferExpired':
      return null;
    case 'contractAccepted':
      return `Vertrag angenommen: ${contractLabel(event.contractId)}`;
    case 'contractDelivered':
      return null;
    case 'contractCompleted':
      return event.blueprint
        ? `Vertrag erfüllt (${goodName(event.good)} → ${islandName(state, event.islandId)}): 📐 Bauplan ${blueprintName(event.blueprint)}`
        : `Vertrag erfüllt (${goodName(event.good)} → ${islandName(state, event.islandId)}): +${formatMoney(event.reward)}`;
    case 'blueprintFound':
      return `📐 Bauplan gefunden: ${blueprintName(event.blueprint)}${blueprintSourceText[event.source]} – jetzt ${definitions.ships[event.blueprint] ? 'im Werftmenü' : definitions.refits?.[event.blueprint] ? 'als Nachrüstung in der Werft' : 'im Baumenü'}`;
    case 'contractFailed':
      return `Vertrag verpasst (${goodName(event.good)} → ${islandName(state, event.islandId)}): −${formatMoney(event.penalty)}`;
    case 'effectStarted':
      return `${islandName(state, event.islandId)}: ${effectText(event.kind, event.good)}`;
    case 'islandUnlocked':
      return `${islandName(state, event.islandId)} erschlossen (${formatMoney(event.cost)})`;
    case 'reputationChanged':
      return null;
    case 'islandGrew':
      return `🌇 ${islandName(state, event.islandId)} wächst: Wohlstand Stufe ${event.level} – ein Bauplatz mehr, bessere Preise`;
    case 'rankReached': {
      const rank = definitions.ranks?.[event.rank];
      return rank
        ? `${rank.icon} Neue Stufe: ${rank.name} – neue Schiffe und Gebäude freigeschaltet`
        : null;
    }
    case 'bankruptcyWarning':
      return `⚠️ Konto im Minus: noch ${event.daysLeft} ${event.daysLeft === 1 ? 'Tag' : 'Tage'} bis zum Bankrott`;
    case 'goalCompleted': {
      const goal = state.progress.goals.find((g) => g.id === event.goalId);
      return `🏁 Ziel erreicht: ${goal ? goalLabel(goal) : event.goalId}`;
    }
    case 'gameWon':
      return '🏆 Kampagne gewonnen!';
    case 'gameLost':
      return `Spiel verloren: ${lossText[event.reason]}`;
    case 'continuedEndless':
      return 'Weiter im Endlosspiel';
    case 'effectEnded':
      return `${islandName(state, event.islandId)}: ${event.kind === 'demandBoom' ? 'Nachfrageboom' : 'Hafenstreik'} vorbei`;
  }
}

const COMPASS = [
  ['Nord', 'N'],
  ['Nordost', 'NO'],
  ['Ost', 'O'],
  ['Südost', 'SO'],
  ['Süd', 'S'],
  ['Südwest', 'SW'],
  ['West', 'W'],
  ['Nordwest', 'NW'],
] as const;

/** Where a wind blowing towards `dir` (map coordinates, y points south) comes from. */
export function windFrom(dir: { x: number; y: number }): { name: string; short: string } {
  // Bearing of the source: 0° north, 90° east.
  const bearing = (Math.atan2(-dir.x, dir.y) * 180) / Math.PI;
  const [name, short] = COMPASS[Math.round(((bearing + 360) % 360) / 45) % 8] ?? COMPASS[0];
  return { name, short };
}
