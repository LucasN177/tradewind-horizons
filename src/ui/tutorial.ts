import type { GameState } from '../core/index.ts';

export interface TutorialStep {
  id: string;
  title: string;
  hint: string;
  done: (state: Readonly<GameState>) => boolean;
}

const hasBuilding = (state: Readonly<GameState>, type: string) =>
  Object.values(state.buildings).some((b) => b.type === type);

/** "First steps" for the starter campaign. Each step is checked against the live game state. */
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'mill',
    title: 'Mühle bauen',
    hint: 'Wähle Westbucht und baue über den Hammer 🔨 unten rechts eine Mühle. Sie macht aus dem Getreide der Farm Mehl.',
    done: (s) => hasBuilding(s, 'mill'),
  },
  {
    id: 'route',
    title: 'Route anlegen',
    hint: 'Öffne die Routen (🧭 unten rechts) und lege eine Route an: in Westbucht Mehl laden, in Ostkap entladen.',
    done: (s) => Object.keys(s.routes).length > 0,
  },
  {
    id: 'assign',
    title: 'Schiff zuweisen',
    hint: 'Wähle die „Alte Möwe“ und gib ihr die Route. Ab jetzt fährt sie selbstständig.',
    done: (s) => Object.values(s.ships).some((ship) => ship.routeId !== null),
  },
  {
    id: 'bakery',
    title: 'Bäckerei bauen',
    hint: 'Wähle Ostkap und baue über den Hammer 🔨 unten rechts eine Bäckerei. Brot bringt dort deutlich mehr als Mehl.',
    done: (s) => hasBuilding(s, 'bakery'),
  },
  {
    id: 'sell',
    title: 'Auto-Verkauf einrichten',
    hint: 'Im Markt von Ostkap: „Auto-Verkauf einrichten“ für Brot. Er verkauft stündlich ab deinem Mindestpreis.',
    done: (s) => Object.values(s.islands).some((i) => Object.keys(i.sellOrders).length > 0),
  },
  {
    id: 'contract',
    title: 'Vertrag annehmen',
    hint: 'Unter „Verträge“ warten Lieferaufträge mit Aufschlag. Erfüllte Verträge steigern dein Ansehen.',
    done: (s) =>
      s.progress.contractsCompleted > 0 ||
      Object.values(s.contracts).some((c) => c.status === 'active'),
  },
];

/** Index of the first open step, or null when every step is done. */
export function currentTutorialStep(state: Readonly<GameState>): number | null {
  const index = TUTORIAL_STEPS.findIndex((step) => !step.done(state));
  return index === -1 ? null : index;
}
