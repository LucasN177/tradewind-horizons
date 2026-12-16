import { useState } from 'react';
import { campaign } from '../../data/index.ts';
import { sendCommands, startNewGame } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { dayOf } from '../../core/index.ts';
import { formatMoney, lossText } from '../format.ts';

/** Shown once a game is won or lost; the world stands still until the player decides. */
export function GameOverDialog({
  onNewGame,
  onLoad,
}: {
  onNewGame: () => void;
  onLoad: () => void;
}) {
  const game = useGameStore((s) => s.game);
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (!game || game.progress.status === 'running') return null;
  const key = `${game.scenarioId}-${game.progress.status}-${game.tick}`;
  const { status, lossReason } = game.progress;
  const nextIndex = campaign.findIndex((s) => s.id === game.scenarioId) + 1;
  const next = status === 'won' && nextIndex > 0 ? campaign[nextIndex] : undefined;
  const close = () => setDismissed(key);

  return (
    <Modal
      open={dismissed !== key}
      onOpenChange={(open) => (open ? null : close())}
      title={status === 'won' ? '🏆 Kampagne gewonnen!' : '💀 Spiel verloren'}
      description={`Tag ${dayOf(game.tick) + 1} · Kontostand ${formatMoney(game.money)}`}
    >
      <div className="space-y-4">
        <p className="rounded-xl bg-sea-950/60 p-3 text-sm">
          {status === 'won'
            ? 'Alle Ziele erreicht. Du kannst mit dieser Reederei im Endlosspiel weitermachen oder das nächste Kapitel beginnen.'
            : lossReason
              ? lossText[lossReason]
              : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          {next ? (
            <Button
              variant="primary"
              onClick={() => {
                void startNewGame(next.id);
                close();
              }}
            >
              ⏭️ Nächstes Kapitel: {next.name}
            </Button>
          ) : null}
          {status === 'won' ? (
            <Button
              variant={next ? 'secondary' : 'primary'}
              onClick={() => {
                sendCommands([{ type: 'continueEndless' }]);
                close();
              }}
            >
              ♾️ Endlos weiterspielen
            </Button>
          ) : null}
          <Button
            onClick={() => {
              close();
              onNewGame();
            }}
          >
            🆕 Neues Spiel
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              close();
              onLoad();
            }}
          >
            📂 Spielstand laden
          </Button>
        </div>
      </div>
    </Modal>
  );
}
