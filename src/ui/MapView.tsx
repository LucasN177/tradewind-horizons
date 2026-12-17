import { weatherAt } from '../core/index.ts';
import { isDiscovered } from '../core/index.ts';
import { shipPosition, type GameState } from '../core/index.ts';
import { select } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { depositIcons } from '../render/deposits.ts';
import { courseFromSvg } from './course.ts';
import { weatherIcon } from './format.ts';

const PADDING = 120;
const ISLAND_RADIUS = 56;

function viewBox(game: GameState): string {
  const islands = Object.values(game.islands);
  const xs = islands.map((i) => i.position.x);
  const ys = islands.map((i) => i.position.y);
  const minX = Math.min(...xs) - PADDING;
  const minY = Math.min(...ys) - PADDING;
  const width = Math.max(...xs) - Math.min(...xs) + 2 * PADDING;
  const height = Math.max(...ys) - Math.min(...ys) + 2 * PADDING;
  return `${minX} ${minY} ${width} ${height}`;
}

/** Simple 2D map (SVG): graphics setting "2D", fallback without WebGL, and shown while 3D loads. */
export function MapView() {
  const game = useGameStore((s) => s.game);
  const selection = useGameStore((s) => s.selection);
  if (!game) return null;

  const islands = Object.values(game.islands).filter((i) => isDiscovered(game, i));
  const ships = Object.values(game.ships).sort((a, b) => a.id.localeCompare(b.id));
  const dockedIndex = new Map<string, number>();

  return (
    <svg
      viewBox={viewBox(game)}
      className="h-full w-full touch-manipulation select-none"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Weltkarte"
      onClick={() => select(null)}
      onClickCapture={(e) => {
        if (courseFromSvg(game, e, ISLAND_RADIUS * 1.4, false)) e.stopPropagation();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        courseFromSvg(game, e, ISLAND_RADIUS * 1.4, true);
      }}
    >
      <defs>
        <pattern id="waves" width="40" height="20" patternUnits="userSpaceOnUse">
          <path d="M0 10 Q10 4 20 10 T40 10" fill="none" stroke="#10304d" strokeWidth="2" />
        </pattern>
      </defs>
      <rect x="-10000" y="-10000" width="20000" height="20000" fill="url(#waves)" />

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
              strokeWidth="3"
              strokeDasharray="10 8"
            />
          );
        }),
      )}

      {islands.map((island) => {
        const selected = selection?.kind === 'island' && selection.id === island.id;
        return (
          <g
            key={island.id}
            className="cursor-pointer"
            opacity={island.unlocked ? 1 : 0.55}
            onClick={(e) => {
              e.stopPropagation();
              select({ kind: 'island', id: island.id });
            }}
          >
            <circle
              cx={island.position.x}
              cy={island.position.y}
              r={ISLAND_RADIUS + 10}
              fill="#1d5a85"
              opacity="0.5"
            />
            <circle
              cx={island.position.x}
              cy={island.position.y}
              r={ISLAND_RADIUS}
              fill="#d9c48f"
              stroke={selected ? '#f5b342' : '#6b5a33'}
              strokeWidth={selected ? 6 : 3}
            />
            <circle cx={island.position.x - 12} cy={island.position.y - 8} r="14" fill="#5f8f4e" />
            <text
              x={island.position.x}
              y={island.position.y + ISLAND_RADIUS + 30}
              textAnchor="middle"
              fontSize="22"
              fontWeight="600"
              fill="#f1e3c2"
            >
              {game.world.homeIslandId === island.id ? '⚓ ' : ''}
              {island.unlocked ? island.name : `🔒 ${island.name}`}
            </text>
            {island.deposits.length > 0 ? (
              <text
                x={island.position.x}
                y={island.position.y + ISLAND_RADIUS + 58}
                textAnchor="middle"
                fontSize="22"
              >
                {depositIcons(island.deposits)}
              </text>
            ) : null}
            <text
              x={island.position.x + ISLAND_RADIUS}
              y={island.position.y - ISLAND_RADIUS}
              fontSize="30"
              textAnchor="middle"
            >
              {weatherIcon[weatherAt(game, island)]}
            </text>
          </g>
        );
      })}

      {ships.map((ship) => {
        let { x, y } = shipPosition(game, ship);
        if (ship.location.kind === 'docked') {
          const n = dockedIndex.get(ship.location.islandId) ?? 0;
          dockedIndex.set(ship.location.islandId, n + 1);
          x += ISLAND_RADIUS + 14 + n * 22;
          y -= ISLAND_RADIUS - 6;
        }
        const selected = selection?.kind === 'ship' && selection.id === ship.id;
        return (
          <g
            key={ship.id}
            transform={`translate(${x} ${y})`}
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              select({ kind: 'ship', id: ship.id });
            }}
          >
            <title>{ship.name}</title>
            <circle r="18" fill="transparent" />
            <path
              d="M-14 -2 L14 -2 L9 8 L-9 8 Z"
              fill="#8b5a2b"
              stroke={selected ? '#f5b342' : '#3b2614'}
              strokeWidth={selected ? 4 : 2}
            />
            <rect x="-3" y="-12" width="6" height="10" fill="#f1e3c2" />
          </g>
        );
      })}
    </svg>
  );
}
