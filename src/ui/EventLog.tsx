import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store.ts';
import { describeEvent } from './format.ts';

const VISIBLE = 6;
/** How long a message stays (ms); rejections stay longer so they are not missed. */
const SHOW_MS = 8_000;
const SHOW_REJECTED_MS = 12_000;
const FADE_MS = 1_000;

export function EventLog() {
  const game = useGameStore((s) => s.game);
  const log = useGameStore((s) => s.log);
  const [now, setNow] = useState(() => Date.now());

  const lifetime = (rejected: boolean) => (rejected ? SHOW_REJECTED_MS : SHOW_MS);
  const entries = game
    ? log
        .map((entry) => {
          const rejected = entry.event.type === 'commandRejected';
          return {
            id: entry.id,
            text: describeEvent(game, entry.event),
            rejected,
            left: entry.at + lifetime(rejected) - now,
          };
        })
        .filter((entry) => entry.text !== null && entry.left > 0)
        .slice(-VISIBLE)
        .reverse()
    : [];
  const newest = log.at(-1)?.at ?? 0;
  const active = entries.length > 0;

  // Re-render while messages are visible, so they fade and disappear on time.
  useEffect(() => {
    if (!active && newest + SHOW_REJECTED_MS < Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [active, newest]);

  if (entries.length === 0) return null;
  return (
    <ul className="pointer-events-none space-y-1 text-xs" aria-live="polite">
      {entries.map((entry, i) => (
        <li
          key={entry.id}
          className={`w-fit max-w-full rounded-md px-2 py-1 backdrop-blur transition-opacity duration-300 ${entry.rejected ? 'bg-red-900/80' : 'bg-sea-950/80'}`}
          style={{ opacity: (1 - i * 0.12) * Math.min(1, entry.left / FADE_MS) }}
        >
          {entry.text}
        </li>
      ))}
    </ul>
  );
}
