import type { BuildingTypeId, GoodId, Season } from './definitions.ts';
import type { Command, RejectionReason } from './commands.ts';
import type {
  BuildingId,
  ContractId,
  EffectId,
  EffectKind,
  IslandId,
  LossReason,
  RouteId,
  ShipId,
} from './state.ts';

/** Things that happened during a tick; consumed by UI, notifications and tests. */
export type GameEvent = { tick: number } & (
  | { type: 'commandRejected'; command: Command; reason: RejectionReason }
  | { type: 'buildingBuilt'; buildingId: BuildingId; buildingType: BuildingTypeId; cost: number }
  | { type: 'shipBought'; shipId: ShipId; cost: number }
  | { type: 'routeCreated'; routeId: RouteId }
  | { type: 'routeDeleted'; routeId: RouteId; name: string; ships: number }
  | { type: 'shipSold'; shipId: ShipId; name: string; price: number; lostCargo: number }
  | {
      type: 'buildingSold';
      buildingId: BuildingId;
      buildingType: BuildingTypeId;
      islandId: IslandId;
      price: number;
    }
  | { type: 'routeAssigned'; shipId: ShipId; routeId: RouteId | null }
  | {
      type: 'shipDeparted';
      shipId: ShipId;
      fromIslandId: IslandId;
      toIslandId: IslandId;
      fuelCost: number;
      windy: boolean;
    }
  | { type: 'shipArrived'; shipId: ShipId; islandId: IslandId }
  | {
      type: 'shipRaided';
      shipId: ShipId;
      lost: { good: string; amount: number }[];
      ransom: number;
    }
  | { type: 'pirateZoneAppeared'; zoneId: string; position: { x: number; y: number } }
  | { type: 'pirateZoneCleared'; zoneId: string }
  | {
      type: 'faresCollected';
      shipId: ShipId;
      islandId: IslandId;
      passengers: number;
      amount: number;
    }
  | {
      type: 'shipCourseSet';
      shipId: ShipId;
      toIslandId: IslandId | null;
      fuelCost: number;
      windy: boolean;
    }
  | { type: 'shipAnchored'; shipId: ShipId }
  | {
      type: 'cargoTransferred';
      shipId: ShipId;
      islandId: IslandId;
      good: GoodId;
      amount: number;
      direction: 'load' | 'unload';
    }
  | { type: 'goodsSold'; islandId: IslandId; good: GoodId; amount: number; revenue: number }
  | { type: 'goodsBought'; islandId: IslandId; good: GoodId; amount: number; cost: number }
  | { type: 'upkeepPaid'; amount: number }
  | { type: 'portUpgraded'; islandId: IslandId; level: number; cost: number }
  | { type: 'storageUpgraded'; islandId: IslandId; capacity: number; cost: number }
  | { type: 'buildSlotBought'; islandId: IslandId; slots: number; cost: number }
  | { type: 'demurragePaid'; shipId: ShipId; islandId: IslandId; amount: number }
  | { type: 'shipStormbound'; shipId: ShipId; islandId: IslandId }
  | { type: 'stormStarted'; islandId: IslandId }
  | { type: 'seasonChanged'; season: Season }
  /** Winter is coming: these ports freeze in `days` days. */
  | { type: 'iceWarning'; islandIds: IslandId[]; days: number }
  | { type: 'portsFrozen'; islandIds: IslandId[] }
  | { type: 'portsThawed'; islandIds: IslandId[] }
  | { type: 'shipIcebound'; shipId: ShipId; islandId: IslandId }
  | { type: 'islandDiscovered'; islandId: IslandId; shipId: ShipId }
  | { type: 'hurricaneForecast'; hours: number }
  | { type: 'overhaulStarted'; shipId: ShipId; islandId: IslandId; cost: number }
  | { type: 'shipOverhauled'; shipId: ShipId }
  | { type: 'hurricaneArrived'; islandIds: IslandId[] }
  | { type: 'shipDisabled'; shipId: ShipId }
  | { type: 'shipTowed'; shipId: ShipId; tugId: ShipId }
  | { type: 'shipRescued'; shipId: ShipId; islandId: IslandId; cost: number }
  | { type: 'captainHired'; shipId: ShipId; name: string; cost: number }
  | { type: 'captainPromoted'; shipId: ShipId; name: string; level: number }
  | { type: 'refitInstalled'; shipId: ShipId; refit: string; cost: number }
  | { type: 'findAppeared'; findId: string; kind: 'wreck' | 'flotsam' }
  | { type: 'flotsamCollected'; shipId: ShipId; amount: number }
  | {
      type: 'wreckSalvaged';
      shipId: ShipId;
      amount: number;
      goods: { good: GoodId; amount: number }[];
    }
  | {
      type: 'blueprintFound';
      /** Ship or building type id. */
      blueprint: string;
      source: 'wreck' | 'contract' | 'milestone';
    }
  /** Refrigerated goods lost in an island's storage today (no cold store there). */
  | { type: 'goodsSpoiled'; islandId: IslandId; lost: { good: GoodId; amount: number }[] }
  | { type: 'shipBrokeDown'; shipId: ShipId }
  | { type: 'shipRepaired'; shipId: ShipId; cost: number; auto?: boolean }
  | { type: 'homeIslandChanged'; islandId: IslandId }
  | { type: 'contractOffered'; contractId: ContractId }
  | { type: 'contractOfferExpired'; contractId: ContractId }
  | { type: 'contractAccepted'; contractId: ContractId }
  | { type: 'contractDelivered'; contractId: ContractId; amount: number }
  | {
      type: 'contractCompleted';
      contractId: ContractId;
      /** Money paid (0 when the contract paid with a blueprint). */
      reward: number;
      /** Blueprint handed over instead of money. */
      blueprint?: string;
      good: GoodId;
      islandId: IslandId;
    }
  | {
      type: 'contractFailed';
      contractId: ContractId;
      penalty: number;
      good: GoodId;
      islandId: IslandId;
    }
  | {
      type: 'effectStarted';
      effectId: EffectId;
      kind: EffectKind;
      islandId: IslandId;
      good: GoodId | null;
    }
  | {
      type: 'effectEnded';
      effectId: EffectId;
      kind: EffectKind;
      islandId: IslandId;
      good: GoodId | null;
    }
  | { type: 'islandUnlocked'; islandId: IslandId; cost: number }
  | { type: 'reputationChanged'; reputation: number; delta: number }
  | { type: 'rankReached'; rank: number }
  | { type: 'islandGrew'; islandId: IslandId; level: number }
  /** Balance was negative at the start of the day; the game is lost when daysLeft reaches 0. */
  | { type: 'bankruptcyWarning'; daysLeft: number }
  | { type: 'goalCompleted'; goalId: string }
  | { type: 'gameWon' }
  | { type: 'gameLost'; reason: LossReason }
  | { type: 'continuedEndless' }
);

/** Distributes over the union so each event variant keeps its own fields. */
export type GameEventInput = GameEvent extends infer E
  ? E extends GameEvent
    ? Omit<E, 'tick'>
    : never
  : never;
