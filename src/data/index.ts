import type { GameDefinitions } from '../core/index.ts';
import { buildings } from './buildings.ts';
import { goods } from './goods.ts';
import { ships } from './ships.ts';

export const definitions: GameDefinitions = { goods, buildings, ships };

export { starterScenario } from './scenarios/starter.ts';
