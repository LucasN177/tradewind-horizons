import { goodName } from '../format.ts';
import { goodIcon } from '../icons.ts';

interface GoodAmount {
  readonly good: string;
  readonly amount: number;
}

/** "2× 🌾 → 1× 🍚": what a building uses and makes, as icons with the names on hover. */
export function Recipe({
  inputs,
  outputs,
}: {
  inputs: readonly GoodAmount[];
  outputs: readonly GoodAmount[];
}) {
  const item = (g: GoodAmount) => (
    <span key={g.good} title={goodName(g.good)} className="whitespace-nowrap">
      {g.amount}× {goodIcon(g.good)}
    </span>
  );
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {inputs.map(item)}
      {inputs.length > 0 && outputs.length > 0 ? <span aria-hidden>→</span> : null}
      {outputs.map(item)}
    </span>
  );
}
