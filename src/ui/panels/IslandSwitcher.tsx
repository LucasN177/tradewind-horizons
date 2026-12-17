import type { GameState, IslandState } from '../../core/index.ts';
import { focusIsland, select } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { minimapBridge } from '../../render/minimap.ts';
import { Button } from '../components/Button.tsx';
import { switcherIslands } from '../islandHelpers.ts';

/** Dropdown and arrows to jump straight to another island; in the port view the camera follows. */
export function IslandSwitcher({ game, island }: { game: GameState; island: IslandState }) {
  const portView = useGameStore((s) => s.focusIslandId !== null);
  const islands = switcherIslands(game);
  if (islands.length < 2) return null;
  const index = islands.findIndex((i) => i.id === island.id);
  const go = (id: string) => {
    if (portView) {
      focusIsland(id);
      return;
    }
    select({ kind: 'island', id });
    const target = game.islands[id];
    if (target) minimapBridge.lookAt?.(target.position.x, target.position.y);
  };
  const step = (delta: number) => {
    const next = islands[(index + delta + islands.length) % islands.length];
    if (next) go(next.id);
  };
  const home = game.world.homeIslandId;
  return (
    <div className="mb-3 flex items-center gap-1.5">
      <Button variant="ghost" aria-label="Vorige Insel" onClick={() => step(-1)}>
        ‹
      </Button>
      <select
        aria-label="Insel wechseln"
        value={island.id}
        onChange={(e) => go(e.target.value)}
        className="min-w-0 flex-1 rounded-lg border border-white/10 bg-sea-800 px-2 py-1.5 text-sm"
      >
        {islands.map((i) => (
          <option key={i.id} value={i.id}>
            {i.id === home ? '⚓ ' : i.unlocked ? '🏝️ ' : '🔒 '}
            {i.name}
          </option>
        ))}
      </select>
      <Button variant="ghost" aria-label="Nächste Insel" onClick={() => step(1)}>
        ›
      </Button>
    </div>
  );
}
