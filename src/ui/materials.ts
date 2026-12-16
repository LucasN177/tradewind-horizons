import { quoteMaterials, type Command, type GoodAmount, type IslandState } from '../core/index.ts';

/** How a build, port upgrade or ship purchase gets its materials. */
export interface MaterialsPlan {
  /** Market purchases to send before the build command itself. */
  readonly prefix: readonly Command[];
  /** Money needed in total: price plus purchases. */
  readonly total: number;
  readonly purchaseCost: number;
  /** Units still missing from the island's storage. */
  readonly missing: readonly GoodAmount[];
  /** Something is missing that the island's market can't supply: it has to come by ship. */
  readonly blocked: boolean;
}

export function planMaterials(
  island: Readonly<IslandState>,
  materials: readonly GoodAmount[] | undefined,
  price: number,
): MaterialsPlan {
  const quote = quoteMaterials(island, materials);
  return {
    prefix: quote.purchase ?? [],
    total: price + quote.purchaseCost,
    purchaseCost: quote.purchaseCost,
    missing: quote.missing,
    blocked: quote.purchase === null,
  };
}
