/** Public API of the headless simulation core. */
export type * from './model/definitions.ts';
export type * from './model/state.ts';
export type * from './model/commands.ts';
export type * from './model/events.ts';
export { SCHEMA_VERSION } from './model/state.ts';
export { advance, step, type StepResult } from './simulation.ts';
export { createNewGame } from './newGame.ts';
export { validateDefinitions, validateScenario } from './validation.ts';
export { buyPrice, sellPrice } from './systems/market.ts';
export { distanceBetween, travelTicks } from './systems/fleet.ts';
export { TICKS_PER_DAY, TICKS_PER_HOUR, dayOf } from './time.ts';
export { MAX_WAIT_TICKS } from './systems/fleet.ts';
export { freeBuildSlots, shipCapacity, shipCargoTotal, shipPosition } from './queries.ts';
