import {
  contractDeadline,
  contractDuration,
  contractRemaining,
  MAX_OPEN_OFFERS,
  type ContractState,
  type GameState,
} from '../../core/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Card, CardTitle, Chip, Tile } from '../components/Cards.tsx';
import { card, muted } from '../components/cardStyles.ts';
import { Modal } from '../components/Modal.tsx';
import { ProgressBar } from '../components/Section.tsx';
import {
  blueprintName,
  contractBlueprint,
  formatDuration,
  formatMoney,
  formatNumber,
  goodName,
  islandName,
} from '../format.ts';
import { goodIcon } from '../icons.ts';

/** Less than a day left: shown in warning colour. */
const URGENT_TICKS = 720;

function GoodBadge({ good }: { good: string }) {
  return (
    <span
      aria-hidden
      className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-2xl"
    >
      {goodIcon(good)}
    </span>
  );
}

function IslandLink({
  game,
  contract,
  onClose,
}: {
  game: GameState;
  contract: ContractState;
  onClose: () => void;
}) {
  return (
    <button
      type="button"
      className="font-semibold underline decoration-white/20 underline-offset-4 hover:decoration-white/60"
      onClick={() => {
        select({ kind: 'island', id: contract.islandId });
        onClose();
      }}
    >
      🏝️ {islandName(game, contract.islandId)}
    </button>
  );
}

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
  const timeLeft = (c: ContractState) => {
    const deadline = contractDeadline(game, c);
    return deadline === null ? null : deadline - game.tick;
  };
  const close = () => onOpenChange(false);
  const pending = active.reduce(
    (sum, c) => sum + (contractBlueprint(game, c) === null ? c.reward : 0),
    0,
  );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="📜 Lieferverträge"
      description={
        noDeadlines
          ? 'Feste Prämie für eine Lieferung. Fristen sind in den Einstellungen abgeschaltet.'
          : 'Feste Prämie für eine Lieferung bis zur Frist. Wer zu spät kommt, zahlt eine Vertragsstrafe.'
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          <Tile icon="📨" label="Angebote" value={`${offers.length}/${MAX_OPEN_OFFERS}`} />
          <Tile icon="🚚" label="Laufend" value={active.length} />
          <Tile icon="💰" label="Offene Prämien" value={formatMoney(pending)} tone="good" />
        </div>

        <Card>
          <CardTitle icon="🚚" aside={<Chip>{active.length}</Chip>}>
            Laufende Verträge
          </CardTitle>
          {active.length === 0 ? (
            <p className={muted}>Keine laufenden Verträge. Nimm unten ein Angebot an.</p>
          ) : (
            <ul className="space-y-2">
              {active.map((c) => {
                const left = timeLeft(c);
                const urgent = left !== null && left < URGENT_TICKS;
                return (
                  <li key={c.id} className="flex gap-3 rounded-xl bg-sea-900/60 p-2.5 text-sm">
                    <GoodBadge good={c.good} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2">
                        <span>
                          {goodName(c.good)} nach{' '}
                          <IslandLink game={game} contract={c} onClose={close} />
                        </span>
                        <span className="font-semibold text-emerald-300 tabular-nums">
                          {contractBlueprint(game, c) === null
                            ? formatMoney(c.reward)
                            : `📐 ${blueprintName(contractBlueprint(game, c) ?? '')}`}
                        </span>
                      </div>
                      <ProgressBar value={c.amount ? c.delivered / c.amount : 0} />
                      <div className="flex flex-wrap justify-between gap-x-2 text-xs">
                        <span className="text-sand-200/70 tabular-nums">
                          📦 {formatNumber(c.delivered)} / {formatNumber(c.amount)} · noch{' '}
                          {formatNumber(contractRemaining(c))}
                        </span>
                        <span
                          className={urgent ? 'font-semibold text-sun-400' : 'text-sand-200/70'}
                        >
                          {left === null ? '♾️ ohne Frist' : `⏱ ${formatDuration(left)}`}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className={`mt-2 ${muted}`}>
            📜 Liefern per Routen-Aufgabe „An Vertrag liefern“ oder im Insel-Menü aus dem Lager.
          </p>
        </Card>

        <Card>
          <CardTitle icon="📨" aside={<Chip>{`${offers.length}/${MAX_OPEN_OFFERS}`}</Chip>}>
            Angebote
          </CardTitle>
          {offers.length === 0 ? (
            <p className={muted}>Gerade keine Angebote. Neue kommen täglich.</p>
          ) : (
            <ul className="space-y-2">
              {offers.map((c) => {
                const duration = contractDuration(game, c.durationTicks);
                return (
                  <li key={c.id} className={`${card} flex items-center gap-3 bg-sea-900/60 p-2.5`}>
                    <GoodBadge good={c.good} />
                    <div className="min-w-0 flex-1 space-y-1 text-sm">
                      <div>
                        <span className="font-semibold tabular-nums">{formatNumber(c.amount)}</span>{' '}
                        {goodName(c.good)} nach{' '}
                        <IslandLink game={game} contract={c} onClose={close} />
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {contractBlueprint(game, c) === null ? (
                          <Chip>💰 {formatMoney(c.reward)}</Chip>
                        ) : (
                          <Chip tone="sun">
                            📐 Bauplan {blueprintName(contractBlueprint(game, c) ?? '')} statt{' '}
                            {formatMoney(c.reward)}
                          </Chip>
                        )}
                        {noDeadlines ? null : <Chip tone="sun">⚖️ {formatMoney(c.penalty)}</Chip>}
                        <Chip>
                          {duration === null ? '♾️ ohne Frist' : `⏱ ${formatDuration(duration)}`}
                        </Chip>
                        <span className="self-center text-sand-200/50">
                          📨 noch {formatDuration(c.offerExpiresTick - game.tick)}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      className="shrink-0"
                      onClick={() => sendCommands([{ type: 'acceptContract', contractId: c.id }])}
                    >
                      ✍️ Annehmen
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className={`mt-2 ${muted}`}>
            💰 Prämie · 📐 Bauplan statt Prämie · ⚖️ Strafe bei Verspätung · ⏱ Frist ab Annahme · 📨
            so lange gilt das Angebot
          </p>
        </Card>
      </div>
    </Modal>
  );
}
