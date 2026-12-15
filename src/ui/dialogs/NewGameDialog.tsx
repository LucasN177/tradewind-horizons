import type { ScenarioDef } from '../../core/index.ts';
import { archipelagoScenario, campaign } from '../../data/index.ts';
import { startNewGame } from '../../state/session.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { Section } from '../components/Section.tsx';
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
    <li className="space-y-2 rounded-lg bg-sea-950/60 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          {label ? <div className="text-xs text-sand-200/60">{label}</div> : null}
          <div className="font-semibold">{scenario.name}</div>
        </div>
        <Button variant="primary" onClick={onStart}>
          Starten
        </Button>
      </div>
      <p className="text-sm text-sand-200/80">{scenario.description}</p>
      <p className="text-xs text-sand-200/60">
        Startkapital {formatMoney(scenario.startMoney)}
        {scenario.timeLimitDays
          ? ` · Zeitlimit ${scenario.timeLimitDays} Tage`
          : ' · ohne Zeitlimit'}
        {scenario.tutorial ? ' · mit Einführung' : ''}
      </p>
      <p className="text-xs text-sand-200/60">
        {scenario.mode === 'campaign' ? 'Ziele: ' : 'Etappenziele: '}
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
      title="Neues Spiel"
      description="Endlosspiel ohne Frist oder Kampagne mit Zielen und Zeitlimit. In beiden Modi bist du nach sieben Tagen im Minus bankrott."
    >
      <div className="space-y-6">
        <Section title="Endlosspiel">
          <ul>
            <ScenarioCard
              scenario={archipelagoScenario}
              onStart={() => start(archipelagoScenario)}
            />
          </ul>
        </Section>
        <Section title="Kampagne">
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
        </Section>
      </div>
    </Modal>
  );
}
