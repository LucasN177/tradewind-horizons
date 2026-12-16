import { openMenu, setSpeed } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { SPEEDS, type Speed } from '../worker/runner.ts';
import { Button } from './components/Button.tsx';
import { BANKRUPTCY_DAYS, breakdownChance } from '../core/index.ts';
import { daysLeft } from './progress.ts';
import { formatClock, formatMoney } from './format.ts';
import { useOnlineStatus } from './useOnlineStatus.ts';

const speedLabel: Record<Speed, string> = { 0: '❚❚', 1: '1×', 2: '2×', 5: '5×' };

export function TopBar({
  onOpenRoutes,
  onOpenFleet,
  onOpenShipyard,
  onOpenSaves,
  onOpenContracts,
  onOpenSettings,
  onOpenGoals,
  onOpenFinances,
}: {
  onOpenFinances: () => void;
  onOpenGoals: () => void;
  onOpenRoutes: () => void;
  onOpenFleet: () => void;
  onOpenShipyard: () => void;
  onOpenSaves: () => void;
  onOpenContracts: () => void;
  onOpenSettings: () => void;
}) {
  const game = useGameStore((s) => s.game);
  const speed = useGameStore((s) => s.speed);
  const online = useOnlineStatus();
  if (!game) return null;
  const offers = Object.values(game.contracts).filter((c) => c.status === 'offered').length;
  const needsRepair = Object.values(game.ships).filter(
    (s) => breakdownChance(s.condition) > 0,
  ).length;
  const { progress } = game;
  const left = daysLeft(game);
  const daysToBankruptcy = BANKRUPTCY_DAYS - progress.negativeDays;

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 bg-sea-900 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <div className="min-w-0">
        <button
          type="button"
          onClick={onOpenFinances}
          title="Finanzen anzeigen"
          className={`rounded-md text-lg font-semibold tabular-nums underline decoration-white/20 underline-offset-4 hover:decoration-white/60 focus-visible:outline-2 focus-visible:outline-sun-400 ${game.money < 0 ? 'text-red-400' : ''}`}
        >
          {formatMoney(game.money)}
        </button>
        <div className="text-xs text-sand-200/60 tabular-nums">
          {formatClock(game.tick)}
          {' · Treibstoff '}
          {formatMoney(game.world.fuelPrice)}
          {online ? '' : ' · offline'}
        </div>
        {progress.negativeDays > 0 && progress.status === 'running' ? (
          <div className="text-xs font-semibold text-red-400" role="alert">
            Im Minus! Bankrott in {daysToBankruptcy} {daysToBankruptcy === 1 ? 'Tag' : 'Tagen'}
          </div>
        ) : null}
      </div>

      <div
        className="flex rounded-lg bg-sea-950 p-0.5"
        role="group"
        aria-label="Spielgeschwindigkeit"
      >
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSpeed(s)}
            aria-pressed={speed === s}
            aria-label={s === 0 ? 'Pause' : `Geschwindigkeit ${s}×`}
            className={`min-h-9 min-w-10 rounded-md px-2 text-sm font-medium ${
              speed === s ? 'bg-sun-400 text-sea-950' : 'text-sand-200 hover:bg-white/10'
            }`}
          >
            {speedLabel[s]}
          </button>
        ))}
      </div>

      <div className="ml-auto flex flex-wrap gap-2">
        <Button onClick={onOpenGoals} title={`Ansehen ${progress.reputation}/100`}>
          🏁 {progress.completedGoals.length}/{progress.goals.length}
          {left !== null ? (
            <span className={`text-xs ${left <= 5 ? 'text-red-400' : 'text-sand-200/70'}`}>
              · {left} T
            </span>
          ) : null}
          <span className="text-xs text-sand-200/70">· ★ {progress.reputation}</span>
        </Button>
        <Button onClick={onOpenContracts}>
          Verträge
          {offers > 0 ? (
            <span className="ml-1.5 rounded-full bg-sun-400 px-1.5 text-xs text-sea-950">
              {offers}
            </span>
          ) : null}
        </Button>
        <Button onClick={onOpenFleet}>
          Flotte
          {needsRepair > 0 ? (
            <span
              className="ml-1.5 rounded-full bg-red-700 px-1.5 text-xs text-white"
              title={`${needsRepair} Schiffe mit erhöhtem Pannenrisiko`}
            >
              {needsRepair}
            </span>
          ) : null}
        </Button>
        <Button onClick={onOpenShipyard}>Werft</Button>
        <Button onClick={onOpenRoutes}>Routen</Button>
        <Button onClick={onOpenSaves}>Spielstände</Button>
        <Button variant="ghost" onClick={openMenu} aria-label="Hauptmenü" title="Hauptmenü">
          ☰
        </Button>
        <Button variant="ghost" onClick={onOpenSettings} aria-label="Einstellungen">
          ⚙
        </Button>
      </div>
    </header>
  );
}
