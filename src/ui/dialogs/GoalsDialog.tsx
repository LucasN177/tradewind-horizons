import { BANKRUPTCY_DAYS, blueprintsActive, goalProgress, type GoalDef } from '../../core/index.ts';
import { definitions, scenarios } from '../../data/index.ts';
import { useGameStore } from '../../state/store.ts';
import { Card, CardTitle, Chip, Tile } from '../components/Cards.tsx';
import { muted } from '../components/cardStyles.ts';
import { Modal } from '../components/Modal.tsx';
import { ProgressBar } from '../components/Section.tsx';
import { formatMoney, formatNumber, goalLabel, lossText } from '../format.ts';
import { blueprintList, currentRank, daysLeft, rankUnlocks, reputationLabel } from '../progress.ts';

function Blueprints() {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const list = blueprintList(game);
  if (list.length === 0) return null;
  const known = list.filter((b) => b.known).length;
  return (
    <Card>
      <CardTitle icon="📐" aside={<Chip>{`${known}/${list.length}`}</Chip>}>
        Baupläne
      </CardTitle>
      <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
        {list.map((b) => (
          <li
            key={b.id}
            className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 ${b.known ? 'bg-emerald-400/10 text-emerald-300' : 'bg-sea-900/60 text-sand-200/60'}`}
          >
            <span>{b.label}</span>
            <span className="text-xs">{b.known ? '✅ vorhanden' : '🔒 fehlt'}</span>
          </li>
        ))}
      </ul>
      <p className={`mt-2 ${muted}`}>
        Diese Schiffe, Gebäude und Nachrüstungen gibt es nicht für Geld allein. Baupläne stecken in
        gehobenen Wracks, in seltenen Bauplan-Verträgen (ab Ansehen 40) und in Etappenzielen mit 📐.
      </p>
    </Card>
  );
}

function RankLadder() {
  const game = useGameStore((s) => s.game);
  const ranks = definitions.ranks ?? [];
  if (!game || ranks.length === 0) return null;
  const { index: current } = currentRank(game);
  const best = game.progress.bestReputation;
  return (
    <Card>
      <CardTitle icon="🪜">Stufen der Reederei</CardTitle>
      <ol className="space-y-2">
        {ranks.map((rank, i) => {
          const reached = i <= current;
          const unlocks = rankUnlocks(i);
          return (
            <li
              key={rank.name}
              className={`flex items-start gap-3 rounded-xl border p-2.5 ${
                i === current ? 'border-sun-400/60 bg-sun-400/10' : 'border-white/10 bg-sea-950/40'
              } ${reached ? '' : 'opacity-75'}`}
            >
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-xl"
              >
                {reached ? rank.icon : '🔒'}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{rank.name}</span>
                  <Chip tone={i === current ? 'sun' : undefined}>★ {rank.minReputation}</Chip>
                  {i === current ? (
                    <span className="text-xs text-sun-400">Deine Stufe</span>
                  ) : !reached ? (
                    <span className={muted}>noch {rank.minReputation - best} Ansehen</span>
                  ) : null}
                </div>
                <p className={muted}>
                  {i === 0
                    ? 'Der Anfang: Farmen, Werkstätten, Kutter und Küstenschiffe.'
                    : unlocks.length > 0
                      ? unlocks.join(' · ')
                      : 'Bessere Verträge'}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const GOAL_ICONS: Record<GoalDef['kind'], string> = {
  money: '💰',
  portLevel: '⚓',
  ownShip: '🚢',
  contracts: '📜',
  islands: '🏝️',
  building: '🏭',
};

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
  const value = (v: number, isMoney: boolean) => (isMoney ? formatMoney(v) : formatNumber(v));
  const done = progress.completedGoals.length;
  const total = progress.goals.length;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`🏁 ${scenario?.name ?? 'Ziele'}`}
      description={
        progress.mode === 'campaign'
          ? `Kampagne${left === null ? '' : ` · noch ${left} ${left === 1 ? 'Tag' : 'Tage'}`}`
          : 'Endlosspiel · Etappenziele ohne Frist'
      }
    >
      <div className="space-y-4">
        {progress.status !== 'running' ? (
          <p className="rounded-lg bg-sun-400/15 px-3 py-2 text-sm text-sun-400">
            {progress.status === 'won'
              ? '🏆 Kampagne gewonnen.'
              : `💀 Spiel verloren. ${progress.lossReason ? lossText[progress.lossReason] : ''}`}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile
            icon="🏁"
            label="Ziele"
            value={`${done}/${total}`}
            tone={done === total && total > 0 ? 'good' : undefined}
          />
          <Tile icon="⭐" label="Ansehen" value={`${progress.reputation}/100`} />
          <Tile
            icon="✅"
            label="Verträge erfüllt"
            value={progress.contractsCompleted}
            tone="good"
          />
          <Tile
            icon="❌"
            label="Verträge verpasst"
            value={progress.contractsFailed}
            tone={progress.contractsFailed > 0 ? 'warn' : undefined}
          />
        </div>

        <Card>
          <CardTitle icon="🎯" aside={<Chip>{`${done}/${total}`}</Chip>}>
            {progress.mode === 'campaign' ? 'Ziele' : 'Etappenziele'}
          </CardTitle>
          {total === 0 ? <p className={muted}>Keine Ziele in diesem Spiel.</p> : null}
          <ul className="space-y-2">
            {progress.goals.map((goal) => {
              const finished = progress.completedGoals.includes(goal.id);
              const { current, target } = goalProgress(game, goal);
              return (
                <li
                  key={goal.id}
                  className={`flex items-center gap-3 rounded-xl p-2.5 text-sm ${finished ? 'bg-emerald-400/10' : 'bg-sea-900/60'}`}
                >
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-xl"
                  >
                    {finished ? '✅' : GOAL_ICONS[goal.kind]}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap justify-between gap-x-2">
                      <span className={finished ? 'text-emerald-300' : ''}>
                        {goalLabel(goal)}
                        {goal.blueprint && blueprintsActive(game) ? (
                          <span className="ml-1.5 text-xs text-sun-400">📐 + Bauplan</span>
                        ) : null}
                      </span>
                      {finished ? (
                        <span className="text-xs text-emerald-300">Geschafft</span>
                      ) : (
                        <span className="text-xs text-sand-200/60 tabular-nums">
                          {value(current, goal.kind === 'money')} /{' '}
                          {value(target, goal.kind === 'money')}
                        </span>
                      )}
                    </div>
                    {finished ? null : <ProgressBar value={target ? current / target : 0} />}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardTitle icon="⭐" aside={<Chip>{reputationLabel(progress.reputation)}</Chip>}>
            Ansehen der Reederei
          </CardTitle>
          <ProgressBar value={progress.reputation / 100} />
          <p className={`mt-2 ${muted}`}>
            Erfüllte Verträge heben das Ansehen, verpasste senken es. Große, gut bezahlte Aufträge
            gibt es erst ab gutem Ansehen. Dein bestes Ansehen bisher ({progress.bestReputation})
            bestimmt die Stufe der Reederei – eine erreichte Stufe bleibt.
          </p>
        </Card>

        <Blueprints />

        <RankLadder />

        <p
          className={`rounded-lg px-3 py-2 text-xs ${progress.negativeDays > 0 ? 'bg-sun-400/15 text-sun-400' : 'bg-sea-950/60 text-sand-200/60'}`}
        >
          💸 Wer {BANKRUPTCY_DAYS} Tage in Folge im Minus ist, geht bankrott
          {progress.negativeDays > 0
            ? ` – du bist seit ${progress.negativeDays} ${progress.negativeDays === 1 ? 'Tag' : 'Tagen'} im Minus!`
            : '.'}
        </p>
      </div>
    </Modal>
  );
}
