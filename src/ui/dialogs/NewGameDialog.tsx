import { useMemo, useState } from 'react';
import {
  DEFAULT_WORLD_SETTINGS,
  generateWorld,
  type ScenarioDef,
  type WorldSettings,
} from '../../core/index.ts';
import { archipelagoScenario, campaign, definitions } from '../../data/index.ts';
import { randomWorldSeed, startNewGame } from '../../state/session.ts';
import { worldSummary } from '../worldOptions.ts';
import { WorldSettingsPanel } from './WorldSettingsPanel.tsx';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { muted } from '../components/cardStyles.ts';
import { Card, CardTitle, Chip } from '../components/Cards.tsx';
import { formatMoney, goalLabel } from '../format.ts';

function ScenarioCard({
  scenario,
  label,
  onStart,
}: {
  scenario: ScenarioDef;
  label?: string;
  onStart: () => void;
}) {
  return (
    <li className="space-y-2 rounded-xl bg-sea-900/60 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-2xl"
          >
            {scenario.mode === 'campaign' ? '🏆' : '🏝️'}
          </span>
          <div>
            {label ? <div className={muted}>{label}</div> : null}
            <div className="font-semibold">{scenario.name}</div>
          </div>
        </div>
        <Button variant="primary" onClick={onStart}>
          ▶️ Starten
        </Button>
      </div>
      <p className="text-sm text-sand-200/80">{scenario.description}</p>
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Chip>💰 {formatMoney(scenario.startMoney)}</Chip>
        <Chip>
          {scenario.timeLimitDays ? `⏳ ${scenario.timeLimitDays} Tage` : '♾️ ohne Zeitlimit'}
        </Chip>
        {scenario.tutorial ? <Chip tone="sun">🎓 mit Einführung</Chip> : null}
      </div>
      <p className={muted}>
        🎯 {scenario.mode === 'campaign' ? 'Ziele: ' : 'Etappenziele: '}
        {scenario.goals.map(goalLabel).join(' · ')}
      </p>
    </li>
  );
}

export function NewGameDialog({
  open,
  onOpenChange,
  confirmReplace = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ask before replacing a running game. */
  confirmReplace?: boolean;
}) {
  const [world, setWorld] = useState<WorldSettings>(() => ({
    ...DEFAULT_WORLD_SETTINGS,
    seed: randomWorldSeed(),
  }));
  const [showWorld, setShowWorld] = useState(false);
  const endless = useMemo(() => generateWorld(definitions, archipelagoScenario, world), [world]);
  const changes = worldSummary(world);

  const start = (scenario: ScenarioDef, worldSettings?: WorldSettings) => {
    if (
      confirmReplace &&
      !confirm(
        `„${scenario.name}" starten? Das aktuelle Spiel wird im Autosave ersetzt. Speichere oder exportiere es vorher, wenn du es behalten willst.`,
      )
    ) {
      return;
    }
    void startNewGame(scenario.id, worldSettings);
    onOpenChange(false);
  };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="🆕 Neues Spiel"
      description="Endlosspiel ohne Frist oder Kampagne mit Zielen und Zeitlimit. In beiden Modi bist du nach sieben Tagen im Minus bankrott."
    >
      <div className="space-y-3">
        <Card>
          <CardTitle icon="♾️">Endlosspiel</CardTitle>
          <div className="space-y-2">
            <ul>
              <ScenarioCard scenario={endless} onStart={() => start(archipelagoScenario, world)} />
            </ul>
            <button
              type="button"
              aria-expanded={showWorld}
              onClick={() => setShowWorld((v) => !v)}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-sm font-medium hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-sun-400"
            >
              <span>
                🌍 Welt anpassen
                <span className="ml-2 text-xs font-normal text-sand-200/60">
                  {changes.length === 0 ? 'Standard' : `${changes.length} geändert`} · Keim{' '}
                  {world.seed}
                </span>
              </span>
              <span aria-hidden>{showWorld ? '▴' : '▾'}</span>
            </button>
            {showWorld ? <WorldSettingsPanel settings={world} onChange={setWorld} /> : null}
          </div>
        </Card>
        <Card>
          <CardTitle icon="🏆">Kampagne</CardTitle>
          <div className="space-y-2">
            <ul className="space-y-3">
              {campaign.map((scenario, i) => (
                <ScenarioCard
                  key={scenario.id}
                  scenario={scenario}
                  label={`Kapitel ${i + 1}`}
                  onStart={() => start(scenario)}
                />
              ))}
            </ul>
          </div>
        </Card>
      </div>
    </Modal>
  );
}
