import { dismissOfflineSummary } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { formatDuration, formatMoney, formatNumber } from '../format.ts';

function formatRealTime(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} Min.`;
  const hours = Math.floor(minutes / 60);
  return `${hours} Std. ${minutes % 60} Min.`;
}

export function OfflineSummaryDialog() {
  const summary = useGameStore((s) => s.offlineSummary);
  if (!summary) return null;
  const rows: [string, string][] =
    summary.mode === 'full'
      ? [
          [
            'Kontostand',
            `${summary.moneyDelta >= 0 ? '+' : '−'}${formatMoney(Math.abs(summary.moneyDelta))}`,
          ],
          [
            'Verkauft',
            `${formatNumber(summary.goodsSold)} Waren für ${formatMoney(summary.revenue)}`,
          ],
          ['Ankünfte', formatNumber(summary.shipArrivals)],
          [
            'Verträge erfüllt / verpasst',
            `${summary.contractsCompleted} / ${summary.contractsFailed}`,
          ],
          ['Neue Vertragsangebote', formatNumber(summary.newOffers)],
        ]
      : [['Produziert', `${formatNumber(summary.produced)} Waren ins Lager`]];

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) dismissOfflineSummary();
      }}
      title="Während du weg warst"
      description={`${formatRealTime(summary.realMs)} weg · ${formatDuration(summary.ticks)} Spielzeit${summary.capped ? ` (begrenzt auf ${formatRealTime(summary.countedMs)})` : ''}`}
    >
      <dl className="space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-4 rounded-lg bg-sea-950/60 px-3 py-2"
          >
            <dt className="text-sand-200/70">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex justify-end">
        <Button onClick={dismissOfflineSummary}>Weiter</Button>
      </div>
    </Modal>
  );
}
