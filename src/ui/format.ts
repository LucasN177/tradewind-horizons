import {
  dayOf,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type BuildingStatus,
  type EffectKind,
  type PortStatus,
  type WeatherKind,
  type GameEvent,
  type GameState,
  type RejectionReason,
} from '../core/index.ts';
import { definitions } from '../data/index.ts';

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
export const buildingName = (id: string): string => definitions.buildings[id]?.name ?? id;
export const shipTypeName = (id: string): string => definitions.ships[id]?.name ?? id;
export const islandName = (state: GameState, id: string): string => state.islands[id]?.name ?? id;

export const buildingStatusText: Record<BuildingStatus, string> = {
  producing: 'Produziert',
  missing_input: 'Rohstoffe fehlen',
  output_blocked: 'Lager voll',
  paused: 'Pausiert',
};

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
};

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
};

export function effectText(kind: EffectKind, good: string | null): string {
  return kind === 'demandBoom'
    ? `Nachfrageboom: ${goodName(good ?? '')}`
    : 'Hafenstreik: keine Abfertigung';
}

/** Human-readable text for the event log; null hides the event. */
export function describeEvent(state: GameState, event: GameEvent): string | null {
  const contractLabel = (id: string) => {
    const c = state.contracts[id];
    return c ? `${c.amount} ${goodName(c.good)} → ${islandName(state, c.islandId)}` : 'Vertrag';
  };
  const shipName = (id: string) => state.ships[id]?.name ?? id;
  switch (event.type) {
    case 'commandRejected':
      return `Abgelehnt: ${reasonText[event.reason]}`;
    case 'buildingBuilt':
      return `${buildingName(event.buildingType)} gebaut (${formatMoney(event.cost)})`;
    case 'shipBought':
      return `${shipName(event.shipId)} gekauft (${formatMoney(event.cost)})`;
    case 'routeCreated':
      return `Route „${state.routes[event.routeId]?.name ?? event.routeId}" angelegt`;
    case 'routeAssigned':
      return event.routeId
        ? `${shipName(event.shipId)} fährt jetzt „${state.routes[event.routeId]?.name ?? ''}"`
        : `${shipName(event.shipId)} hat keine Route mehr`;
    case 'shipDeparted':
      return `${shipName(event.shipId)} legt ab nach ${islandName(state, event.toIslandId)}${event.windy ? ' (Wind)' : ''}${event.fuelCost ? ` · Treibstoff −${formatMoney(event.fuelCost)}` : ''}`;
    case 'shipArrived':
      return `${shipName(event.shipId)} erreicht ${islandName(state, event.islandId)}`;
    case 'goodsSold':
      return `${formatNumber(event.amount)} ${goodName(event.good)} verkauft: +${formatMoney(event.revenue)}`;
    case 'goodsBought':
      return `${formatNumber(event.amount)} ${goodName(event.good)} gekauft: −${formatMoney(event.cost)}`;
    case 'upkeepPaid':
      return `Unterhalt bezahlt: −${formatMoney(event.amount)}`;
    case 'portUpgraded':
      return `Hafen ${islandName(state, event.islandId)} ausgebaut (${formatMoney(event.cost)})`;
    case 'demurragePaid':
      return `Liegegeld für ${shipName(event.shipId)}: −${formatMoney(event.amount)}`;
    case 'shipStormbound':
      return `${shipName(event.shipId)} wartet wegen Sturm in ${islandName(state, event.islandId)}`;
    case 'stormStarted':
      return `Sturm über ${islandName(state, event.islandId)}`;
    case 'shipBrokeDown':
      return `Motorschaden: ${shipName(event.shipId)} kommt nur langsam voran`;
    case 'shipRepaired':
      return `${shipName(event.shipId)} repariert (${formatMoney(event.cost)})`;
    case 'contractOffered':
      return `Neues Vertragsangebot: ${contractLabel(event.contractId)}`;
    case 'contractOfferExpired':
      return null;
    case 'contractAccepted':
      return `Vertrag angenommen: ${contractLabel(event.contractId)}`;
    case 'contractDelivered':
      return null;
    case 'contractCompleted':
      return `Vertrag erfüllt (${goodName(event.good)} → ${islandName(state, event.islandId)}): +${formatMoney(event.reward)}`;
    case 'contractFailed':
      return `Vertrag verpasst (${goodName(event.good)} → ${islandName(state, event.islandId)}): −${formatMoney(event.penalty)}`;
    case 'effectStarted':
      return `${islandName(state, event.islandId)}: ${effectText(event.kind, event.good)}`;
    case 'effectEnded':
      return `${islandName(state, event.islandId)}: ${event.kind === 'demandBoom' ? 'Nachfrageboom' : 'Hafenstreik'} vorbei`;
  }
}
