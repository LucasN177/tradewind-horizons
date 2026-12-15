import type { GameDefinitions } from '../core/index.ts';
import { buildings } from './buildings.ts';
import { goods } from './goods.ts';
import { ports } from './ports.ts';
import { ships } from './ships.ts';

export const definitions: GameDefinitions = { goods, buildings, ships, ports };

export { starterScenario } from './scenarios/starter.ts';

import type { ScenarioDef } from '../core/index.ts';
import { starterScenario as starter } from './scenarios/starter.ts';

/** All scenarios by id (used to fill in data when migrating old save games). */
export const scenarios: Readonly<Record<string, ScenarioDef>> = { [starter.id]: starter };
