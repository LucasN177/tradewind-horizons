import type { GameDefinitions, ScenarioDef } from '../core/index.ts';
import { buildings } from './buildings.ts';
import { goods } from './goods.ts';
import { ports } from './ports.ts';
import { ranks } from './ranks.ts';
import { refits } from './refits.ts';
import { archipelagoScenario } from './scenarios/archipelago.ts';
import { containerAgeScenario } from './scenarios/containerAge.ts';
import { starterScenario } from './scenarios/starter.ts';
import { timberNorthScenario } from './scenarios/timberNorth.ts';
import { ships } from './ships.ts';

export const definitions: GameDefinitions = { goods, buildings, ships, ports, ranks, refits };

export { archipelagoScenario, containerAgeScenario, starterScenario, timberNorthScenario };

/** Campaign scenarios in play order. */
export const campaign: readonly ScenarioDef[] = [
  starterScenario,
  timberNorthScenario,
  containerAgeScenario,
];

/** All scenarios by id (new games, and filling in data when migrating old saves). */
export const scenarios: Readonly<Record<string, ScenarioDef>> = Object.fromEntries(
  [archipelagoScenario, ...campaign].map((s) => [s.id, s]),
);
