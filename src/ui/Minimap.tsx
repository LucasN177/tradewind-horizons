import { useState, type MouseEvent } from 'react';
import { shipPosition, type GameState, type Position } from '../core/index.ts';
import { minimapBounds, minimapBridge } from '../render/minimap.ts';
import { focusIsland, select } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';

/** Sizes in hundredths of the map's larger side, so they read the same on every map. */
const SIZE = { island: 3.6, ship: 1.7, line: 0.5 } as const;

/** Island hit by a click at this point, if any (a little generous for fingers). */
function islandAt(game: GameState, point: Position, radius: number): string | null {
  let best: string | null = null;
  let bestDistance = radius * 1.6;
  for (const island of Object.values(game.islands)) {
    const d = Math.hypot(island.position.x - point.x, island.position.y - point.y);
    if (d < bestDistance) {
      best = island.id;
      bestDistance = d;
    }
  }
  return best;
}

function lookAt(point: Position): void {
  if (useGameStore.getState().focusIslandId) {
    // Leave the port view; the camera rig then flies to the pending point.
    minimapBridge.pending = point;
    focusIsland(null);
  } else {
    minimapBridge.lookAt?.(point.x, point.y);
  }
}

/** Overview in the bottom-left corner: islands, ships, the visible area; click to look there. */
export function Minimap() {
  const game = useGameStore((s) => s.game);
  const selection = useGameStore((s) => s.selection);
  const [open, setOpen] = useState(true);
  if (!game) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto rounded-lg bg-sea-950/80 px-2 py-1 text-xs shadow-lg backdrop-blur hover:bg-sea-900"
      >
        🗺 Minimap
      </button>
    );
  }

  const bounds = minimapBounds(game);
  const unit = Math.max(bounds.width, bounds.height) / 100;
  const islandRadius = SIZE.island * unit;
  const line = SIZE.line * unit;
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const point = { x: p.x, y: p.y };
    const islandId = islandAt(game, point, islandRadius);
    if (islandId) select({ kind: 'island', id: islandId });
    lookAt(islandId ? (game.islands[islandId]?.position ?? point) : point);
  };

  return (
    <div className="pointer-events-auto relative w-32 overflow-hidden rounded-xl border border-white/15 bg-sea-950/80 shadow-lg backdrop-blur sm:w-52">
      <svg
        viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
        preserveAspectRatio="xMidYMid meet"
        className="block aspect-square w-full cursor-crosshair touch-manipulation select-none"
        role="img"
        aria-label="Minimap: Klick zeigt diese Stelle der Karte"
        onClick={onClick}
      >
        {Object.values(game.routes).map((route) =>
          route.stops.map((stop, i) => {
            const next = route.stops[(i + 1) % route.stops.length];
            const a = game.islands[stop.islandId]?.position;
            const b = next ? game.islands[next.islandId]?.position : undefined;
            if (!a || !b) return null;
            return (
              <line
                key={`${route.id}-${i}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#f1e3c2"
                strokeOpacity="0.25"
                strokeWidth={line}
                strokeDasharray={`${3 * line} ${2 * line}`}
              />
            );
          }),
        )}
        {Object.values(game.islands).map((island) => {
          const selected = selection?.kind === 'island' && selection.id === island.id;
          const home = game.world.homeIslandId === island.id;
          return (
            <g key={island.id} opacity={island.unlocked ? 1 : 0.45}>
              <circle
                cx={island.position.x}
                cy={island.position.y}
                r={islandRadius}
                fill={island.unlocked ? '#5f8f4e' : '#6b7c6a'}
                stroke={selected ? '#f5b342' : home ? '#f1e3c2' : '#d9c48f'}
                strokeWidth={selected ? 2.4 * line : home ? 1.6 * line : line}
              />
              {home ? (
                <text
                  x={island.position.x}
                  y={island.position.y + islandRadius * 0.32}
                  textAnchor="middle"
                  fontSize={islandRadius * 0.9}
                  fill="#f1e3c2"
                  aria-hidden
                >
                  ⚓
                </text>
              ) : null}
            </g>
          );
        })}
        {Object.values(game.ships).map((ship) => {
          const p = shipPosition(game, ship);
          const selected = selection?.kind === 'ship' && selection.id === ship.id;
          const sailing = ship.location.kind === 'sailing';
          return (
            <circle
              key={ship.id}
              cx={p.x + (sailing ? 0 : islandRadius * 0.9)}
              cy={p.y - (sailing ? 0 : islandRadius * 0.9)}
              r={(selected ? 1.4 : 1) * SIZE.ship * unit}
              fill="#f5b342"
              stroke="#0b1d30"
              strokeWidth={line * 0.8}
            />
          );
        })}
        <polygon
          ref={(element) => {
            minimapBridge.footprint = element;
          }}
          fill="#f1e3c2"
          fillOpacity="0.08"
          stroke="#f1e3c2"
          strokeOpacity="0.8"
          strokeWidth={line * 1.2}
          strokeLinejoin="round"
          pointerEvents="none"
        />
      </svg>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="absolute top-1 right-1 rounded-md px-1.5 text-xs leading-5 text-sand-200/70 hover:bg-white/10"
        aria-label="Minimap ausblenden"
        title="Minimap ausblenden"
      >
        ×
      </button>
    </div>
  );
}
