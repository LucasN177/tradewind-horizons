import { dayOf } from '../core/index.ts';
import { scenarios } from '../data/index.ts';
import { continueGame } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { formatMoney } from './format.ts';

function MenuButton({
  children,
  hint,
  primary = false,
  onClick,
}: {
  children: string;
  hint?: string | undefined;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full flex-col items-start rounded-xl px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sun-400 ${
        primary
          ? 'bg-sun-400 text-sea-950 hover:bg-sun-400/90'
          : 'bg-sea-900/70 text-sand-200 hover:bg-sea-700/80'
      }`}
    >
      <span className="text-base font-semibold">{children}</span>
      {hint ? (
        <span className={`text-xs ${primary ? 'text-sea-950/70' : 'text-sand-200/60'}`}>
          {hint}
        </span>
      ) : null}
    </button>
  );
}

/** Title screen over the slowly turning world; the game is paused behind it. */
export function MainMenu({
  onNewGame,
  onSaves,
  onSettings,
  onWhatsNew,
}: {
  onWhatsNew: () => void;
  onNewGame: () => void;
  onSaves: () => void;
  onSettings: () => void;
}) {
  const game = useGameStore((s) => s.game);
  const hasSave = useGameStore((s) => s.hasSave);
  const scenario = game ? scenarios[game.scenarioId] : undefined;
  const continueHint =
    game && hasSave
      ? `${scenario?.name ?? 'Spiel'} · ${game.progress.mode === 'campaign' ? 'Kampagne' : 'Endlos'} · Tag ${dayOf(game.tick) + 1} · ${formatMoney(game.money)}`
      : undefined;

  return (
    <div className="absolute inset-0 z-20 flex items-stretch bg-gradient-to-r from-sea-950/95 via-sea-950/70 to-transparent">
      <div className="flex w-full max-w-md flex-col justify-center gap-8 p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-menu-edge sm:p-10">
        <header>
          <p className="text-xs font-semibold tracking-[0.3em] text-sun-400 uppercase">
            Reederei-Simulation
          </p>
          <h1 className="mt-2 text-4xl leading-tight font-bold text-sand-200 sm:text-5xl">
            Tradewind
            <br />
            Horizons
          </h1>
          <p className="mt-3 text-sm text-sand-200/70">
            By Lucas Nagelsmann
          </p>
          <p className="mt-3 text-sm text-sand-200/70">
            Vom klapprigen Holzkutter zum Containerterminal: Baue Lieferketten zwischen Inseln auf
            und bring deine Waren pünktlich ans Ziel.
          </p>
        </header>

        <nav className="flex flex-col gap-2" aria-label="Hauptmenü">
          {hasSave ? (
            <MenuButton primary hint={continueHint} onClick={continueGame}>
              Weiterspielen
            </MenuButton>
          ) : null}
          <MenuButton primary={!hasSave} hint="Endlosspiel oder Kampagne" onClick={onNewGame}>
            Neues Spiel
          </MenuButton>
          <MenuButton hint="Laden, speichern, exportieren, importieren" onClick={onSaves}>
            Spielstände
          </MenuButton>
          <MenuButton hint="Grafik, Offline-Fortschritt, Einführung" onClick={onSettings}>
            Einstellungen
          </MenuButton>
        </nav>

        <p className="text-xs text-sand-200/40">
          Läuft offline und speichert automatisch auf diesem Gerät.
          <br />
          Version {__APP_VERSION__}
          {__APP_BUILD__ === 'dev' ? ' (Entwicklung)' : ` (${__APP_BUILD__})`} ·{' '}
          <button type="button" className="underline hover:text-sand-200/80" onClick={onWhatsNew}>
            Was ist neu
          </button>
        </p>
      </div>
    </div>
  );
}
