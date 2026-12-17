import { OVERHAUL_WEAR_PERCENT } from './fleet.ts';
import { emit, type SimContext } from '../context.ts';
import type { GameDefinitions, RefitDef, ShipDef } from '../model/definitions.ts';
import type { CaptainState, CaptainTrait, GameState, ShipState } from '../model/state.ts';
import { nextInt } from '../rng.ts';

/**
 * Captains and refits (endless games only, each with its own switch):
 *
 * - Captains (world.captains): hired for a docked ship. They gain experience with every
 *   distance sailed; each level makes the ship a little faster and thriftier. Every captain
 *   brings a trait, a second one from level 3. They cost a hiring fee and a daily wage.
 * - Refits (world.refits): equipment fitted at a shipyard, one per slot (1 slot for the
 *   first tier, 2 for the second, 3 from the third). Some need a blueprint
 *   (systems/blueprints.ts).
 *
 * Both work through effectiveShipDef(): the ship's class values adjusted for its captain and
 * refits, used by the fleet for speed, fuel, wear, cranes, sight and storms.
 */

export const CAPTAIN_HIRE_COST = 1_500_00;
export const CAPTAIN_WAGE_PER_LEVEL = 15_00;
/** Experience (distance sailed) needed for levels 1–5. */
export const CAPTAIN_LEVELS: readonly number[] = [0, 1_500, 4_000, 9_000, 18_000];
/** Per level above the first. */
export const CAPTAIN_SPEED_PERCENT_PER_LEVEL = 2;
export const CAPTAIN_FUEL_PERCENT_PER_LEVEL = -2;
/** Level at which the captain learns a second trait. */
export const SECOND_TRAIT_LEVEL = 3;

export const CAPTAIN_TRAITS: readonly CaptainTrait[] = [
  'thrifty',
  'swift',
  'careful',
  'stormproof',
  'quickhands',
];
/** What each trait does (percent of the class value, or a fixed crane rate). */
export const TRAIT_EFFECTS: Readonly<
  Record<CaptainTrait, Omit<RefitDef, 'id' | 'name' | 'description' | 'cost'>>
> = {
  thrifty: { fuelPercent: -15 },
  swift: { speedPercent: 8 },
  careful: { wearPercent: -40 },
  stormproof: { stormproof: true },
  quickhands: { ownGearUnitsPerHour: 40 },
};

const FIRST_NAMES = [
  'Hanne',
  'Jonas',
  'Marit',
  'Ole',
  'Svea',
  'Piet',
  'Ilka',
  'Bente',
  'Kalle',
  'Femke',
  'Lasse',
  'Antje',
];
const LAST_NAMES = [
  'Hansen',
  'Petersen',
  'Brodersen',
  'Janssen',
  'Thiessen',
  'Carstens',
  'Ahrens',
  'Lüders',
  'Feddersen',
  'Ketels',
];

export function captainsActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.captains !== false;
}

export function refitsActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.refits !== false;
}

export function captainLevel(captain: Readonly<CaptainState>): number {
  let level = 1;
  CAPTAIN_LEVELS.forEach((needed, i) => {
    if (captain.experience >= needed) level = i + 1;
  });
  return level;
}

/** Experience still missing for the next level; null at the top level. */
export function experienceToNextLevel(captain: Readonly<CaptainState>): number | null {
  const next = CAPTAIN_LEVELS[captainLevel(captain)];
  return next === undefined ? null : next - captain.experience;
}

export function captainWage(state: Readonly<GameState>, ship: Readonly<ShipState>): number {
  if (!ship.captain || !captainsActive(state)) return 0;
  return CAPTAIN_WAGE_PER_LEVEL * captainLevel(ship.captain);
}

/** Refit slots of a ship class: 1 for the first tier, 2 for the second, 3 from the third. */
export function refitSlots(def: Readonly<ShipDef>): number {
  return Math.min(3, Math.max(1, def.tier ?? 1));
}

/** Refits that count right now (refits switched on, known to the definitions). */
function activeRefits(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  ship: Readonly<ShipState>,
) {
  if (!refitsActive(state)) return [];
  return (ship.refits ?? []).map((id) => defs.refits?.[id]).filter((r): r is RefitDef => !!r);
}

/** The ship's class values adjusted for its captain and refits. */
export function effectiveShipDef(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  ship: Readonly<ShipState>,
): ShipDef {
  const base = defs.ships[ship.type];
  if (!base) throw new Error(`Ship ${ship.id} has unknown type ${ship.type}`);
  const effects: Omit<RefitDef, 'id' | 'name' | 'description' | 'cost'>[] = [
    ...activeRefits(state, defs, ship),
  ];
  if (ship.captain && captainsActive(state)) {
    const steps = captainLevel(ship.captain) - 1;
    effects.push({
      speedPercent: steps * CAPTAIN_SPEED_PERCENT_PER_LEVEL,
      fuelPercent: steps * CAPTAIN_FUEL_PERCENT_PER_LEVEL,
    });
    for (const trait of ship.captain.traits) effects.push(TRAIT_EFFECTS[trait]);
  }
  if (ship.overhauledUntilTick !== undefined && ship.overhauledUntilTick > state.tick)
    effects.push({ wearPercent: OVERHAUL_WEAR_PERCENT });
  const speedFactor = state.world.shipSpeed ?? 100;
  if (effects.length === 0 && speedFactor === 100) return base;
  const sum = (key: 'speedPercent' | 'fuelPercent' | 'wearPercent' | 'sightBonus') =>
    effects.reduce((total, e) => total + (e[key] ?? 0), 0);
  const gear = Math.max(
    base.ownGearUnitsPerHour ?? 0,
    ...effects.map((e) => e.ownGearUnitsPerHour ?? 0),
  );
  const sight = sum('sightBonus');
  return {
    ...base,
    speedPerDay: Math.max(
      1,
      Math.round((base.speedPerDay * (100 + sum('speedPercent')) * speedFactor) / 10_000),
    ),
    fuelPerDay: Math.max(0, Math.round((base.fuelPerDay * (100 + sum('fuelPercent'))) / 100)),
    wearPerDay: Math.max(0, (base.wearPerDay * (100 + sum('wearPercent'))) / 100),
    ...(gear > 0 ? { ownGearUnitsPerHour: gear } : {}),
    ...(sight > 0 ? { scoutRange: (base.scoutRange ?? 0) + sight } : {}),
    ...(base.stormproof || effects.some((e) => e.stormproof) ? { stormproof: true } : {}),
  };
}

function pick<T>(state: GameState, items: readonly T[]): T | undefined {
  if (items.length === 0) return undefined;
  const [index, next] = nextInt(state.rng, 0, items.length - 1);
  state.rng = next;
  return items[index];
}

/** A new captain with a random name and one trait. */
export function newCaptain(state: GameState): CaptainState {
  const first = pick(state, FIRST_NAMES) ?? 'Hanne';
  const last = pick(state, LAST_NAMES) ?? 'Hansen';
  const trait = pick(state, CAPTAIN_TRAITS) ?? 'thrifty';
  return { name: `${first} ${last}`, experience: 0, traits: [trait] };
}

/** After a leg: experience for the captain, a promotion and maybe a second trait. */
export function gainExperience(ctx: SimContext, ship: ShipState, distance: number): void {
  const captain = ship.captain;
  if (!captain || !captainsActive(ctx.state) || distance <= 0) return;
  const before = captainLevel(captain);
  captain.experience += Math.round(distance);
  const after = captainLevel(captain);
  if (after <= before) return;
  if (after >= SECOND_TRAIT_LEVEL && captain.traits.length < 2) {
    const trait = pick(
      ctx.state,
      CAPTAIN_TRAITS.filter((t) => !captain.traits.includes(t)),
    );
    if (trait) captain.traits.push(trait);
  }
  emit(ctx, { type: 'captainPromoted', shipId: ship.id, name: captain.name, level: after });
}
