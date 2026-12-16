import type { ScenarioDef } from '../../core/index.ts';
import { archipelagoScenario, campaign } from '../../data/index.ts';
import { startNewGame } from '../../state/session.ts';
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
  const start = (scenario: ScenarioDef) => {
    if (
      confirmReplace &&
      !confirm(
        `„${scenario.name}" starten? Das aktuelle Spiel wird im Autosave ersetzt. Speichere oder exportiere es vorher, wenn du es behalten willst.`,
      )
    ) {
      return;
    }
    void startNewGame(scenario.id);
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
              <ScenarioCard
                scenario={archipelagoScenario}
                onStart={() => start(archipelagoScenario)}
              />
            </ul>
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
