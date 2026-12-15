import type { BuildingTypeId, GoodId } from './definitions.ts';
import type { Command, RejectionReason } from './commands.ts';
import type { BuildingId, IslandId, RouteId, ShipId } from './state.ts';

/** Things that happened during a tick; consumed by UI, notifications and tests. */
export type GameEvent = { tick: number } & (
  | { type: 'commandRejected'; command: Command; reason: RejectionReason }
  | { type: 'buildingBuilt'; buildingId: BuildingId; buildingType: BuildingTypeId; cost: number }
  | { type: 'shipBought'; shipId: ShipId; cost: number }
  | { type: 'routeCreated'; routeId: RouteId }
  | { type: 'routeAssigned'; shipId: ShipId; routeId: RouteId | null }
  | { type: 'shipDeparted'; shipId: ShipId; fromIslandId: IslandId; toIslandId: IslandId }
  | { type: 'shipArrived'; shipId: ShipId; islandId: IslandId }
  | { type: 'goodsSold'; islandId: IslandId; good: GoodId; amount: number; revenue: number }
  | { type: 'goodsBought'; islandId: IslandId; good: GoodId; amount: number; cost: number }
  | { type: 'upkeepPaid'; amount: number }
);

/** Distributes over the union so each event variant keeps its own fields. */
export type GameEventInput = GameEvent extends infer E
  ? E extends GameEvent
    ? Omit<E, 'tick'>
    : never
  : never;
