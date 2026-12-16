import { DEFAULT_WORLD_SETTINGS, type WorldOptionKey, type WorldSettings } from '../core/index.ts';

export interface WorldOptionChoice {
  value: string;
  label: string;
}

export interface WorldOption {
  key: WorldOptionKey;
  icon: string;
  label: string;
  hint: string;
  choices: WorldOptionChoice[];
}

/** World generation options for new endless games, in display order. */
export const worldOptions: WorldOption[] = [
  {
    key: 'layout',
    icon: '🗺️',
    label: 'Inseln',
    hint: 'Zufällig: neue Himmelsrichtungen, ähnliche Entfernungen vom Heimathafen.',
    choices: [
      { value: 'classic', label: 'Klassisch' },
      { value: 'random', label: 'Zufällig' },
    ],
  },
  {
    key: 'mapSize',
    icon: '📏',
    label: 'Kartengröße',
    hint: 'Weitere Wege kosten mehr Zeit und Treibstoff.',
    choices: [
      { value: 'compact', label: 'Kompakt' },
      { value: 'normal', label: 'Normal' },
      { value: 'wide', label: 'Weit' },
    ],
  },
  {
    key: 'weather',
    icon: '🌦️',
    label: 'Wetter',
    hint: 'Wind bremst Schiffe, Stürme halten sie im Hafen.',
    choices: [
      { value: 'calm', label: 'Ruhig' },
      { value: 'normal', label: 'Normal' },
      { value: 'stormy', label: 'Stürmisch' },
    ],
  },
  {
    key: 'resources',
    icon: '⛏️',
    label: 'Rohstoffe',
    hint: 'Angebot und Vorrat der Märkte, dazu ein Bauplatz mehr oder weniger je Insel.',
    choices: [
      { value: 'scarce', label: 'Knapp' },
      { value: 'normal', label: 'Normal' },
      { value: 'rich', label: 'Reich' },
    ],
  },
  {
    key: 'events',
    icon: '🎲',
    label: 'Ereignisse',
    hint: 'Nachfrageschübe und Hafenstreiks.',
    choices: [
      { value: 'rare', label: 'Selten' },
      { value: 'normal', label: 'Normal' },
      { value: 'frequent', label: 'Häufig' },
    ],
  },
  {
    key: 'startMoney',
    icon: '💰',
    label: 'Startkapital',
    hint: 'Geld zu Beginn.',
    choices: [
      { value: 'low', label: 'Knapp' },
      { value: 'normal', label: 'Normal' },
      { value: 'high', label: 'Üppig' },
    ],
  },
  {
    key: 'islandPrices',
    icon: '🏝️',
    label: 'Inselpreise',
    hint: 'Was das Erschließen neuer Inseln kostet.',
    choices: [
      { value: 'cheap', label: 'Günstig' },
      { value: 'normal', label: 'Normal' },
      { value: 'expensive', label: 'Teuer' },
    ],
  },
];

/** Short summary of the settings that differ from the defaults, e.g. "Inseln: Zufällig". */
export function worldSummary(settings: WorldSettings): string[] {
  return worldOptions
    .filter((o) => settings[o.key] !== DEFAULT_WORLD_SETTINGS[o.key])
    .map((o) => {
      const choice = o.choices.find((c) => c.value === settings[o.key]);
      return `${o.icon} ${o.label}: ${choice?.label ?? settings[o.key]}`;
    });
}
