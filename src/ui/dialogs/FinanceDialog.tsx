import { useState } from 'react';
import { FINANCE_HISTORY_DAYS, isIncomeCategory, type GameState } from '../../core/index.ts';
import { useGameStore } from '../../state/store.ts';
import { Modal } from '../components/Modal.tsx';
import { Card, CardTitle } from '../components/Cards.tsx';
import { card, muted } from '../components/cardStyles.ts';
import {
  CATEGORY_ORDER,
  categoryIcon,
  categoryText,
  dayResult,
  routeRows,
  shipRows,
  sumCategories,
  type DayResult,
  type EntityRow,
} from '../finance.ts';
import { formatMoney, shipTypeName } from '../format.ts';
import { shipIcon } from '../icons.ts';

/** Gain/loss pair, validated against the panel surface (sea-900) for colour-vision deficiencies. */
const GAIN = '#3aa9c9';
const LOSS = '#e46f55';
const CHART_HEIGHT = 140;

function signed(cents: number): string {
  return `${cents > 0 ? '+' : ''}${formatMoney(cents)}`;
}

function MoneyTile({
  icon,
  label,
  value,
  tone,
}: {
  icon: string;
  label: string;
  value: string;
  tone?: 'gain' | 'loss' | undefined;
}) {
  return (
    <div className={`${card} flex items-center gap-3 px-3 py-2.5`}>
      <span aria-hidden className="text-2xl">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-xs text-sand-200/60">{label}</div>
        <div className="flex items-center gap-1.5 text-base font-semibold tabular-nums">
          {tone ? (
            <span
              aria-hidden
              className="inline-block size-2 rounded-full"
              style={{ background: tone === 'gain' ? GAIN : LOSS }}
            />
          ) : null}
          {value}
        </div>
      </div>
    </div>
  );
}

/** Daily operating result as bars above/below zero, with a hover/tap tooltip. */
function DailyChart({ days, today }: { days: DayResult[]; today: number }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => Math.abs(d.result)));
  const half = CHART_HEIGHT / 2;
  const shown = days.find((d) => d.day === active) ?? days.at(-1);

  return (
    <figure className="space-y-2">
      <div className="min-h-10 text-xs text-sand-200/80" aria-live="polite">
        {shown ? (
          <>
            <span className="font-semibold text-sand-200">
              Tag {shown.day + 1}
              {shown.day === today ? ' (läuft noch)' : ''}:
            </span>{' '}
            Ergebnis {signed(shown.result)} · Einnahmen {formatMoney(shown.income)} · laufende
            Kosten {formatMoney(shown.expenses)}
            {shown.investments ? ` · Investitionen ${formatMoney(shown.investments)}` : ''}
          </>
        ) : null}
      </div>
      <div
        className="relative flex items-stretch justify-end gap-0.5"
        style={{ height: CHART_HEIGHT }}
        onPointerLeave={() => setActive(null)}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 border-t border-white/25"
          style={{ top: half }}
        />
        {days.map((d) => {
          const size = Math.max(d.result === 0 ? 0 : 2, (Math.abs(d.result) / max) * (half - 4));
          const up = d.result >= 0;
          const isActive = d.day === (active ?? days.at(-1)?.day);
          return (
            <button
              key={d.day}
              type="button"
              className="relative rounded-sm focus-visible:outline-2 focus-visible:outline-sun-400"
              style={{
                // One fixed slot per history day, so a short history does not make huge bars.
                flex: `0 0 calc((100% - ${FINANCE_HISTORY_DAYS - 1} * 2px) / ${FINANCE_HISTORY_DAYS})`,
                background: isActive ? 'rgba(255,255,255,0.06)' : 'transparent',
              }}
              aria-label={`Tag ${d.day + 1}: Ergebnis ${signed(d.result)}`}
              onPointerEnter={() => setActive(d.day)}
              onFocus={() => setActive(d.day)}
              onClick={() => setActive(d.day)}
            >
              <span
                className="absolute inset-x-[15%]"
                style={{
                  background: up ? GAIN : LOSS,
                  height: size,
                  ...(up
                    ? { bottom: half, borderRadius: '4px 4px 0 0' }
                    : { top: half, borderRadius: '0 0 4px 4px' }),
                  opacity: d.day === today ? 0.6 : 1,
                }}
              />
            </button>
          );
        })}
      </div>
      <figcaption className="flex justify-between text-xs text-sand-200/50">
        <span>vor {FINANCE_HISTORY_DAYS - 1} Tagen</span>
        <span>Ergebnis pro Tag ohne Investitionen; heute blasser, weil der Tag noch läuft</span>
        <span>heute</span>
      </figcaption>
    </figure>
  );
}

function Categories({ game }: { game: GameState }) {
  const sums = sumCategories(game.finances.days);
  const rows = CATEGORY_ORDER.filter((c) => (sums[c] ?? 0) > 0);
  if (rows.length === 0) return <p className="text-sm text-sand-200/60">Noch keine Buchungen.</p>;
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((category) => (
          <tr key={category} className="border-t border-white/5">
            <td className="py-1.5">
              <span aria-hidden className="mr-2">
                {categoryIcon[category]}
              </span>
              {categoryText[category]}
            </td>
            <td className="text-right tabular-nums">
              {isIncomeCategory(category) ? '+' : '−'}
              {formatMoney(sums[category] ?? 0)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Entities({
  rows,
  empty,
  icon,
}: {
  rows: EntityRow[];
  empty: string;
  icon: (row: EntityRow) => string;
}) {
  if (rows.length === 0) return <p className="text-sm text-sand-200/60">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-sand-200/60">
        <tr>
          <th className="font-normal">Name</th>
          <th className="text-right font-normal">Einnahmen</th>
          <th className="text-right font-normal">Kosten</th>
          <th className="text-right font-normal">Ergebnis</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-t border-white/5">
            <td className="py-1.5">
              <div>
                <span aria-hidden className="mr-1.5">
                  {icon(row)}
                </span>
                {row.name}
              </div>
              <div className="text-xs text-sand-200/50">{row.detail}</div>
            </td>
            <td className="text-right tabular-nums">{formatMoney(row.totals.income)}</td>
            <td className="text-right tabular-nums">{formatMoney(row.totals.expenses)}</td>
            <td className="text-right font-semibold tabular-nums">
              <span
                aria-hidden
                className="mr-1 inline-block size-2 rounded-full"
                style={{ background: row.result >= 0 ? GAIN : LOSS }}
              />
              {signed(row.result)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FinanceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const days = game.finances.days.map(dayResult);
  const week = days.slice(-7);
  const sum = (key: keyof DayResult) => week.reduce((total, d) => total + d[key], 0);
  const today = days.at(-1)?.day ?? 0;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="💶 Finanzen"
      description={`Kontostand ${formatMoney(game.money)} · Kacheln: letzte 7 Tage · Verlauf: ${FINANCE_HISTORY_DAYS} Tage`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MoneyTile icon="💰" label="Einnahmen" value={formatMoney(sum('income'))} />
          <MoneyTile icon="🧾" label="Laufende Kosten" value={formatMoney(sum('expenses'))} />
          <MoneyTile
            icon={sum('result') >= 0 ? '📈' : '📉'}
            label="Ergebnis"
            value={signed(sum('result'))}
            tone={sum('result') >= 0 ? 'gain' : 'loss'}
          />
          <MoneyTile icon="🏗️" label="Investitionen" value={formatMoney(sum('investments'))} />
        </div>
        <Card>
          <CardTitle icon="📊">Ergebnis pro Tag</CardTitle>
          {days.length > 0 ? (
            <DailyChart days={days} today={today} />
          ) : (
            <p className={muted}>Noch keine Buchungen.</p>
          )}
        </Card>
        <Card>
          <CardTitle icon="🗂️">{`Nach Art (${FINANCE_HISTORY_DAYS} Tage)`}</CardTitle>
          <Categories game={game} />
        </Card>
        <Card>
          <CardTitle icon="🚢">Schiffe (seit Kauf)</CardTitle>
          <Entities
            rows={shipRows(game, shipTypeName)}
            empty="Keine Schiffe."
            icon={(row) => shipIcon(game.ships[row.id]?.type ?? '')}
          />
        </Card>
        <Card>
          <CardTitle icon="🧭">Routen (seit Anlage)</CardTitle>
          <Entities rows={routeRows(game)} empty="Noch keine Routen." icon={() => '🧭'} />
        </Card>
        <p className={muted}>
          ℹ️ Schiffe und Routen: Verkäufe aus dem Laderaum, Treibstoff, Unterhalt, Liegegeld und
          Reparaturen. Vertragsprämien und Auto-Verkäufe aus dem Insellager zählen nur in der
          Gesamtübersicht.
        </p>
      </div>
    </Modal>
  );
}
