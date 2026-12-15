import { BANKRUPTCY_DAYS, goalProgress } from '../../core/index.ts';
import { scenarios } from '../../data/index.ts';
import { useGameStore } from '../../state/store.ts';
import { Modal } from '../components/Modal.tsx';
import { ProgressBar, Section } from '../components/Section.tsx';
import { formatMoney, formatNumber, goalLabel, lossText } from '../format.ts';
import { daysLeft, reputationLabel } from '../progress.ts';

export function GoalsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const { progress } = game;
  const scenario = scenarios[game.scenarioId];
  const left = daysLeft(game);
  const money = (value: number, isMoney: boolean) =>
    isMoney ? formatMoney(value) : formatNumber(value);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={scenario?.name ?? 'Ziele'}
      description={
        progress.mode === 'campaign'
          ? `Kampagne · ${left === null ? '' : `noch ${left} ${left === 1 ? 'Tag' : 'Tage'}`}`
          : 'Endlosspiel · Etappenziele ohne Frist'
      }
    >
      <div className="space-y-6">
        {progress.status !== 'running' ? (
          <p className="rounded-lg bg-sun-400/15 p-2 text-sm text-sun-400">
            {progress.status === 'won'
              ? 'Kampagne gewonnen.'
              : `Spiel verloren. ${progress.lossReason ? lossText[progress.lossReason] : ''}`}
          </p>
        ) : null}
        <Section
          title={progress.mode === 'campaign' ? 'Ziele' : 'Etappenziele'}
          aside={
            <span className="text-xs text-sand-200/60">
              {progress.completedGoals.length} / {progress.goals.length}
            </span>
          }
        >
          {progress.goals.length === 0 ? (
            <p className="text-sm text-sand-200/60">Keine Ziele in diesem Spiel.</p>
          ) : null}
          <ul className="space-y-2">
            {progress.goals.map((goal) => {
              const done = progress.completedGoals.includes(goal.id);
              const { current, target } = goalProgress(game, goal);
              return (
                <li key={goal.id} className="space-y-1 rounded-lg bg-sea-950/60 p-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className={done ? 'text-sun-400' : ''}>
                      {done ? '✓ ' : ''}
                      {goalLabel(goal)}
                    </span>
                    {done ? null : (
                      <span className="text-xs text-sand-200/60 tabular-nums">
                        {money(current, goal.kind === 'money')} /{' '}
                        {money(target, goal.kind === 'money')}
                      </span>
                    )}
                  </div>
                  {done ? null : <ProgressBar value={target ? current / target : 0} />}
                </li>
              );
            })}
          </ul>
        </Section>
        <Section title="Reederei">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg bg-sea-950/60 px-2 py-1.5">
              <dt className="text-xs text-sand-200/60">Ansehen</dt>
              <dd>
                {progress.reputation} / 100 · {reputationLabel(progress.reputation)}
              </dd>
            </div>
            <div className="rounded-lg bg-sea-950/60 px-2 py-1.5">
              <dt className="text-xs text-sand-200/60">Verträge erfüllt / verpasst</dt>
              <dd>
                {progress.contractsCompleted} / {progress.contractsFailed}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-sand-200/60">
            Erfüllte Verträge heben das Ansehen, verpasste senken es. Große, gut bezahlte Aufträge
            gibt es erst ab gutem Ansehen. Wer {BANKRUPTCY_DAYS} Tage in Folge im Minus ist, geht
            bankrott
            {progress.negativeDays > 0
              ? ` – du bist seit ${progress.negativeDays} ${progress.negativeDays === 1 ? 'Tag' : 'Tagen'} im Minus!`
              : '.'}
          </p>
        </Section>
      </div>
    </Modal>
  );
}
