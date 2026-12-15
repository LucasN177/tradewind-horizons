import type { BuildingTypeId, GoodId } from './definitions.ts';
import type { Command, RejectionReason } from './commands.ts';
import type {
  BuildingId,
  ContractId,
  EffectId,
  EffectKind,
  IslandId,
  RouteId,
  ShipId,
} from './state.ts';

/** Things that happened during a tick; consumed by UI, notifications and tests. */
export type GameEvent = { tick: number } & (
  | { type: 'commandRejected'; command: Command; reason: RejectionReason }
  | { type: 'buildingBuilt'; buildingId: BuildingId; buildingType: BuildingTypeId; cost: number }
  | { type: 'shipBought'; shipId: ShipId; cost: number }
  | { type: 'routeCreated'; routeId: RouteId }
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
  | { type: 'goodsSold'; islandId: IslandId; good: GoodId; amount: number; revenue: number }
  | { type: 'goodsBought'; islandId: IslandId; good: GoodId; amount: number; cost: number }
  | { type: 'upkeepPaid'; amount: number }
  | { type: 'portUpgraded'; islandId: IslandId; level: number; cost: number }
  | { type: 'demurragePaid'; shipId: ShipId; islandId: IslandId; amount: number }
  | { type: 'shipStormbound'; shipId: ShipId; islandId: IslandId }
  | { type: 'stormStarted'; islandId: IslandId }
  | { type: 'shipBrokeDown'; shipId: ShipId }
  | { type: 'shipRepaired'; shipId: ShipId; cost: number }
  | { type: 'contractOffered'; contractId: ContractId }
  | { type: 'contractOfferExpired'; contractId: ContractId }
  | { type: 'contractAccepted'; contractId: ContractId }
  | { type: 'contractDelivered'; contractId: ContractId; amount: number }
  | {
      type: 'contractCompleted';
      contractId: ContractId;
      reward: number;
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
);

/** Distributes over the union so each event variant keeps its own fields. */
export type GameEventInput = GameEvent extends infer E
  ? E extends GameEvent
    ? Omit<E, 'tick'>
    : never
  : never;
