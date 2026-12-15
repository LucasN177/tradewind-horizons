import { useGameStore } from '../state/store.ts';
import { describeEvent } from './format.ts';

const VISIBLE = 6;

export function EventLog() {
  const game = useGameStore((s) => s.game);
  const log = useGameStore((s) => s.log);
  if (!game || log.length === 0) return null;

  const entries = log
    .map((entry) => ({
      id: entry.id,
      text: describeEvent(game, entry.event),
      rejected: entry.event.type === 'commandRejected',
    }))
    .filter((entry) => entry.text !== null)
    .slice(-VISIBLE)
    .reverse();

  return (
    <ul className="pointer-events-none space-y-1 text-xs" aria-live="polite">
      {entries.map((entry, i) => (
        <li
          key={entry.id}
          className={`w-fit max-w-full rounded-md px-2 py-1 backdrop-blur ${entry.rejected ? 'bg-red-900/80' : 'bg-sea-950/80'}`}
          style={{ opacity: 1 - i * 0.12 }}
        >
          {entry.text}
        </li>
      ))}
    </ul>
  );
}
