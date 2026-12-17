import { emit, sortedKeys, type SimContext } from '../context.ts';
import type { GameDefinitions } from '../model/definitions.ts';
import type { GameState } from '../model/state.ts';
import { nextInt } from '../rng.ts';

/**
 * Blueprints (endless games, switch world.blueprints): a few special ships and buildings
 * (marked `blueprint` in the definitions) cannot be bought with money alone. Their blueprint
 * comes from a raised wreck, a rare blueprint contract or a milestone. Switched off, they
 * are available like everything else.
 */

/** Chance (percent) that a raised wreck also holds a blueprint. */
export const WRECK_BLUEPRINT_PERCENT = 40;
/** Chance (percent) that a new contract offer pays with a blueprint instead of money. */
export const BLUEPRINT_CONTRACT_PERCENT = 15;
/** Reputation needed before blueprint contracts are offered. */
export const BLUEPRINT_CONTRACT_REPUTATION = 40;

export type BlueprintSource = 'wreck' | 'contract' | 'milestone';

export function blueprintsActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.blueprints !== false;
}

/** Every ship type, building type and refit that needs a blueprint, in a stable order. */
export function blueprintIds(defs: GameDefinitions): string[] {
  const refits = defs.refits ?? {};
  return [
    ...sortedKeys(defs.ships).filter((id) => defs.ships[id]?.blueprint === true),
    ...sortedKeys(defs.buildings).filter((id) => defs.buildings[id]?.blueprint === true),
    ...sortedKeys(refits).filter((id) => refits[id]?.blueprint === true),
  ];
}

function needsBlueprint(defs: GameDefinitions, id: string): boolean {
  return (
    defs.ships[id]?.blueprint === true ||
    defs.buildings[id]?.blueprint === true ||
    defs.refits?.[id]?.blueprint === true
  );
}

/** Owning one counts as knowing its blueprint (games from before blueprints). */
function ownsOne(state: Readonly<GameState>, id: string): boolean {
  return (
    Object.values(state.ships).some((s) => s.type === id || (s.refits ?? []).includes(id)) ||
    Object.values(state.buildings).some((b) => b.type === id)
  );
}

/** Whether the company may buy or build this ship or building type as far as blueprints go. */
export function hasBlueprint(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  id: string,
): boolean {
  if (!blueprintsActive(state) || !needsBlueprint(defs, id)) return true;
  return (state.world.knownBlueprints ?? []).includes(id) || ownsOne(state, id);
}

/** Blueprints the company does not have yet. */
export function missingBlueprints(state: Readonly<GameState>, defs: GameDefinitions): string[] {
  return blueprintIds(defs).filter((id) => !hasBlueprint(state, defs, id));
}

/** Blueprints already promised by an offered or running contract. */
function promised(state: Readonly<GameState>): Set<string> {
  return new Set(
    Object.values(state.contracts)
      .map((c) => c.blueprint)
      .filter((b): b is string => b !== undefined),
  );
}

/** Adds a blueprint to the company's collection; false if it was known already. */
export function grantBlueprint(ctx: SimContext, id: string, source: BlueprintSource): boolean {
  const { state, defs } = ctx;
  if (hasBlueprint(state, defs, id)) return false;
  state.world.knownBlueprints = [...(state.world.knownBlueprints ?? []), id];
  emit(ctx, { type: 'blueprintFound', blueprint: id, source });
  return true;
}

/** Picks a missing blueprint at random (seeded); undefined if there is none left. */
function pickMissing(
  ctx: SimContext,
  exclude: ReadonlySet<string> = new Set(),
): string | undefined {
  const missing = missingBlueprints(ctx.state, ctx.defs).filter((id) => !exclude.has(id));
  if (missing.length === 0) return undefined;
  const [index, rng] = nextInt(ctx.state.rng, 0, missing.length - 1);
  ctx.state.rng = rng;
  return missing[index];
}

/** A random missing blueprint for the company, if it has not got them all. */
export function grantRandomBlueprint(ctx: SimContext, source: BlueprintSource): string | null {
  if (!blueprintsActive(ctx.state)) return null;
  const id = pickMissing(ctx, promised(ctx.state));
  if (!id) return null;
  grantBlueprint(ctx, id, source);
  return id;
}

/** A raised wreck sometimes holds a blueprint. */
export function wreckBlueprint(ctx: SimContext): void {
  if (!blueprintsActive(ctx.state) || missingBlueprints(ctx.state, ctx.defs).length === 0) return;
  const [roll, rng] = nextInt(ctx.state.rng, 0, 99);
  ctx.state.rng = rng;
  if (roll < WRECK_BLUEPRINT_PERCENT) grantRandomBlueprint(ctx, 'wreck');
}

/** For a new contract offer: a blueprint to pay with instead of money, sometimes. */
export function contractBlueprint(ctx: SimContext): string | undefined {
  const { state } = ctx;
  if (!blueprintsActive(state) || state.progress.reputation < BLUEPRINT_CONTRACT_REPUTATION)
    return undefined;
  const open = promised(state);
  if (missingBlueprints(state, ctx.defs).every((id) => open.has(id))) return undefined;
  const [roll, rng] = nextInt(state.rng, 0, 99);
  state.rng = rng;
  if (roll >= BLUEPRINT_CONTRACT_PERCENT) return undefined;
  return pickMissing(ctx, open);
}
