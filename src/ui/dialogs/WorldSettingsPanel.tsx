import { useState } from 'react';
import {
  CLASSIC_WORLD_SETTINGS,
  DEFAULT_WORLD_SETTINGS,
  parseWorldSeed,
  type WorldOptionKey,
  type WorldSettings,
} from '../../core/index.ts';
import { randomWorldSeed } from '../../state/session.ts';
import { Button } from '../components/Button.tsx';
import { muted } from '../components/cardStyles.ts';
import { worldOptions } from '../worldOptions.ts';

/** Seed and options for generating the world of a new endless game. */
export function WorldSettingsPanel({
  settings,
  onChange,
}: {
  settings: WorldSettings;
  onChange: (settings: WorldSettings) => void;
}) {
  const [seedText, setSeedText] = useState(String(settings.seed));
  const setOption = (key: WorldOptionKey, value: string) =>
    onChange({ ...settings, [key]: value } as WorldSettings);
  const setSeed = (text: string) => {
    setSeedText(text);
    onChange({ ...settings, seed: parseWorldSeed(text) });
  };
  const matches = (preset: Omit<WorldSettings, 'seed'>) =>
    worldOptions.every((o) => settings[o.key] === preset[o.key]);

  return (
    <div className="space-y-3 rounded-xl bg-sea-900/60 p-3">
      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
          <span className="shrink-0">🌱 Weltkeim</span>
          <input
            value={seedText}
            maxLength={40}
            onChange={(e) => setSeed(e.target.value)}
            className="min-w-0 flex-1 rounded-lg bg-sea-950/70 px-2 py-1.5 tabular-nums outline-none focus-visible:ring-1 focus-visible:ring-sun-400"
            aria-label="Weltkeim"
          />
        </label>
        <Button title="Zufälliger Weltkeim" onClick={() => setSeed(String(randomWorldSeed()))}>
          🎲
        </Button>
        <Button
          variant="ghost"
          title="Große Welt mit mehr und größeren Inseln"
          disabled={matches(DEFAULT_WORLD_SETTINGS)}
          onClick={() => onChange({ ...DEFAULT_WORLD_SETTINGS, seed: settings.seed })}
        >
          ↺ Standard
        </Button>
        <Button
          variant="ghost"
          title="Der Smaragd-Archipel genau wie entworfen"
          disabled={matches(CLASSIC_WORLD_SETTINGS)}
          onClick={() => onChange({ ...CLASSIC_WORLD_SETTINGS, seed: settings.seed })}
        >
          🏝️ Klassisch
        </Button>
      </div>
      <p className={muted}>
        Gleicher Keim und gleiche Einstellungen ergeben dieselbe Welt. Zahlen oder Wörter gehen.
      </p>
      <ul className="space-y-2.5">
        {worldOptions.map((option) => (
          <li key={option.key} className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">
                {option.icon} {option.label}
              </span>
              <div
                role="radiogroup"
                aria-label={option.label}
                className="flex rounded-lg bg-sea-950/70 p-0.5"
              >
                {option.choices.map((choice) => {
                  const active = settings[option.key] === choice.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setOption(option.key, choice.value)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sun-400 ${active ? 'bg-sun-400 text-sea-950' : 'text-sand-200 hover:bg-white/10'}`}
                    >
                      {choice.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <p className={muted}>{option.hint}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
