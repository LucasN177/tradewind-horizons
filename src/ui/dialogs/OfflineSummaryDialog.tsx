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
  const rows: [string, string, string][] =
    summary.mode === 'full'
      ? [
          [
            summary.moneyDelta >= 0 ? '📈' : '📉',
            'Kontostand',
            `${summary.moneyDelta >= 0 ? '+' : '−'}${formatMoney(Math.abs(summary.moneyDelta))}`,
          ],
          [
            '💰',
            'Verkauft',
            `${formatNumber(summary.goodsSold)} Waren für ${formatMoney(summary.revenue)}`,
          ],
          ['⚓', 'Ankünfte', formatNumber(summary.shipArrivals)],
          [
            '📜',
            'Verträge erfüllt / verpasst',
            `${summary.contractsCompleted} / ${summary.contractsFailed}`,
          ],
          ['📨', 'Neue Vertragsangebote', formatNumber(summary.newOffers)],
        ]
      : [['🏭', 'Produziert', `${formatNumber(summary.produced)} Waren ins Lager`]];

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) dismissOfflineSummary();
      }}
      title="🌙 Während du weg warst"
      description={`${formatRealTime(summary.realMs)} weg · ${formatDuration(summary.ticks)} Spielzeit${summary.capped ? ` (begrenzt auf ${formatRealTime(summary.countedMs)})` : ''}`}
    >
      <dl className="space-y-2 text-sm">
        {rows.map(([icon, label, value]) => (
          <div key={label} className="flex items-center gap-3 rounded-xl bg-sea-950/60 px-3 py-2.5">
            <span aria-hidden className="text-xl">
              {icon}
            </span>
            <dt className="flex-1 text-sand-200/70">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex justify-end">
        <Button variant="primary" onClick={dismissOfflineSummary}>
          ▶️ Weiter
        </Button>
      </div>
    </Modal>
  );
}
