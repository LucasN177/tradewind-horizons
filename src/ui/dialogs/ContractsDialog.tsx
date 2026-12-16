import {
  contractDeadline,
  contractDuration,
  contractRemaining,
  MAX_OPEN_OFFERS,
  type ContractState,
} from '../../core/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { Section } from '../components/Section.tsx';
import { formatDuration, formatMoney, formatNumber, goodName, islandName } from '../format.ts';

export function ContractsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  const all = Object.values(game.contracts);
  const offers = all
    .filter((c) => c.status === 'offered')
    .sort((a, b) => a.offerExpiresTick - b.offerExpiresTick);
  const active = all
    .filter((c) => c.status === 'active')
    .sort((a, b) => a.deadlineTick - b.deadlineTick);
  const noDeadlines = game.world.contractDeadlinePercent === null;
  const offerDuration = (c: ContractState) => {
    const ticks = contractDuration(game, c.durationTicks);
    return ticks === null ? 'ohne Frist' : `Frist ${formatDuration(ticks)} ab Annahme`;
  };
  const timeLeft = (c: ContractState) => {
    const deadline = contractDeadline(game, c);
    return deadline === null ? null : deadline - game.tick;
  };

  const target = (c: ContractState) => (
    <button
      type="button"
      className="underline"
      onClick={() => {
        select({ kind: 'island', id: c.islandId });
        onOpenChange(false);
      }}
    >
      {islandName(game, c.islandId)}
    </button>
  );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Lieferverträge"
      description={
        noDeadlines
          ? 'Feste Prämie für eine Lieferung. Fristen sind in den Einstellungen abgeschaltet.'
          : 'Feste Prämie für eine Lieferung bis zur Frist. Wer zu spät kommt, zahlt eine Vertragsstrafe.'
      }
    >
      <div className="space-y-5">
        <Section title={`Angebote (${offers.length}/${MAX_OPEN_OFFERS})`}>
          {offers.length === 0 ? (
            <p className="text-sm text-sand-200/60">Gerade keine Angebote. Neue kommen täglich.</p>
          ) : (
            <ul className="space-y-2">
              {offers.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-sea-950/60 p-3 text-sm"
                >
                  <div>
                    <div className="font-medium">
                      {formatNumber(c.amount)} {goodName(c.good)} nach {target(c)}
                    </div>
                    <div className="text-xs text-sand-200/60">
                      Prämie {formatMoney(c.reward)}
                      {noDeadlines ? '' : ` · Strafe ${formatMoney(c.penalty)}`} ·{' '}
                      {offerDuration(c)} · Angebot gilt noch{' '}
                      {formatDuration(c.offerExpiresTick - game.tick)}
                    </div>
                  </div>
                  <Button
                    onClick={() => sendCommands([{ type: 'acceptContract', contractId: c.id }])}
                  >
                    Annehmen
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Laufende Verträge">
          {active.length === 0 ? (
            <p className="text-sm text-sand-200/60">Keine laufenden Verträge.</p>
          ) : (
            <ul className="space-y-2">
              {active.map((c) => {
                const left = timeLeft(c);
                return (
                  <li key={c.id} className="rounded-lg bg-sea-950/60 p-3 text-sm">
                    <div className="font-medium">
                      {formatNumber(c.delivered)} / {formatNumber(c.amount)} {goodName(c.good)} nach{' '}
                      {target(c)}
                    </div>
                    <div
                      className={`text-xs ${left !== null && left < 720 ? 'text-red-400' : 'text-sand-200/60'}`}
                    >
                      Noch {formatNumber(contractRemaining(c))} offen ·{' '}
                      {left === null ? 'ohne Frist' : `Frist in ${formatDuration(left)}`} ·{' '}
                      {formatMoney(c.reward)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-xs text-sand-200/60">
            Liefern: per Routen-Aktion „An Vertrag liefern“ oder im Insel-Panel aus dem Lager.
          </p>
        </Section>
      </div>
    </Modal>
  );
}
