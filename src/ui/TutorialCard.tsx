import { scenarios } from '../data/index.ts';
import { updateSettings } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { Button } from './components/Button.tsx';
import { currentTutorialStep, TUTORIAL_STEPS } from './tutorial.ts';

/** Floating "first steps" card for tutorial scenarios; hidden for good via the settings. */
export function TutorialCard() {
  const game = useGameStore((s) => s.game);
  const settings = useGameStore((s) => s.settings);
  if (!game || !settings.showTutorial || !scenarios[game.scenarioId]?.tutorial) return null;
  const index = currentTutorialStep(game);
  const step = index === null ? null : TUTORIAL_STEPS[index];
  const hide = () => void updateSettings({ ...settings, showTutorial: false });

  return (
    <aside
      aria-label="Erste Schritte"
      className="absolute top-2 left-2 z-10 w-[min(20rem,calc(100%-1rem))] space-y-2 rounded-xl bg-sea-900/95 p-3 text-sm shadow-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold tracking-wider text-sand-200/60 uppercase">
          Erste Schritte {index === null ? '' : `· ${index + 1}/${TUTORIAL_STEPS.length}`}
        </h2>
        <Button variant="ghost" className="min-h-7 px-2 text-xs" onClick={hide}>
          Ausblenden
        </Button>
      </div>
      {step ? (
        <>
          <p className="font-semibold">{step.title}</p>
          <p className="text-sand-200/80">{step.hint}</p>
        </>
      ) : (
        <p className="text-sand-200/80">
          Geschafft! Deine Lieferkette läuft. Behalte unter „Ziele“ den Fortschritt und die Frist im
          Blick.
        </p>
      )}
      <ol className="flex gap-1" aria-hidden>
        {TUTORIAL_STEPS.map((s, i) => (
          <li
            key={s.id}
            className={`h-1 flex-1 rounded-full ${index === null || i < index ? 'bg-sun-400' : 'bg-white/15'}`}
          />
        ))}
      </ol>
    </aside>
  );
}
