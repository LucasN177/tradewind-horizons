import type { GoodAmount, IslandState } from '../../core/index.ts';
import { formatMoney, goodName } from '../format.ts';
import { goodIcon } from '../icons.ts';
import type { MaterialsPlan } from '../materials.ts';
import { Chip } from './Cards.tsx';
import { muted } from './cardStyles.ts';

/** Building materials with what the island's storage holds, and how the gap gets filled. */
export function Materials({
  island,
  materials,
  plan,
}: {
  island: Readonly<IslandState>;
  materials: readonly GoodAmount[] | undefined;
  plan: MaterialsPlan;
}) {
  if (!materials || materials.length === 0) return null;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className={muted}>🧱 Material</span>
        {materials.map((m) => {
          const have = island.storage[m.good] ?? 0;
          return (
            <Chip key={m.good} tone={have < m.amount ? 'sun' : undefined}>
              <span title={goodName(m.good)}>
                {goodIcon(m.good)} {Math.min(have, m.amount)}/{m.amount} {goodName(m.good)}
              </span>
            </Chip>
          );
        })}
      </div>
      {plan.missing.length > 0 ? (
        <p className="text-xs text-sun-400">
          {plan.blocked
            ? `⚠️ Fehlt im Lager und am Markt von ${island.name} – bring es per Schiff hin`
            : `🛒 Fehlendes kommt vom Markt hier (+${formatMoney(plan.purchaseCost)})`}
        </p>
      ) : null}
    </div>
  );
}
