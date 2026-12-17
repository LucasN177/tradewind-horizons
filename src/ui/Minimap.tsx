import { useMemo, useState, type MouseEvent } from 'react';
import {
  guardedAreas,
  isFrozen,
  isDiscovered,
  findsActive,
  hurricanesActive,
  seaFogActive,
  EXPLORE_CELL,
  fogActive,
  sightOf,
  piratesActive,
  courseProgress,
  seaCurrents,
  canalPassages,
  tradeWindsActive,
  windDirection,
  seaPath,
  shipPosition,
  zoneRadius,
  type GameState,
  type Position,
  type ShipState,
} from '../core/index.ts';
import { definitions } from '../data/index.ts';
import { ISLAND_RADIUS, WORLD_SCALE } from '../render/layout.ts';
import { islandOutline, minimapBounds, minimapBridge } from '../render/minimap.ts';
import { focusIsland, select } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { courseFromSvg } from './course.ts';

/** Sizes in hundredths of the map's larger side, so they read the same on every map. */
const SIZE = { ship: 2.2, line: 0.45, marker: 5 } as const;
/** Island radius in game units, for clicks (a little generous for fingers). */
const HIT_RADIUS = (ISLAND_RADIUS / WORLD_SCALE) * 1.8;
/** Islands are drawn larger than true size so they read well on the small chart. */
const ISLAND_ENLARGE = 1.3;

const SUN = '#f5b342';
const SAND = '#f1e3c2';
const NIGHT = '#0b1d30';
/** Clear sea around a known island on the chart (game units). */

/** Island hit by a click at this point, if any. */
function islandAt(game: GameState, point: Position): string | null {
  let best: string | null = null;
  let bestDistance = HIT_RADIUS;
  for (const island of Object.values(game.islands)) {
    if (!isDiscovered(game, island)) continue;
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

/** The same area, widened to a square so the chart fills its frame. */
function squared(b: { x: number; y: number; width: number; height: number }) {
  const side = Math.max(b.width, b.height);
  return {
    x: b.x - (side - b.width) / 2,
    y: b.y - (side - b.height) / 2,
    width: side,
    height: side,
  };
}

/** Direction a ship points on the chart: towards its destination, otherwise up. */
function shipHeading(game: GameState, ship: ShipState): number {
  // Along the leg of the course round the islands the ship is on now.
  const progress = courseProgress(game, ship);
  if (progress) {
    const a = progress.path[progress.segment];
    const b = progress.path[progress.segment + 1];
    if (a && b) return Math.atan2(b.y - a.y, b.x - a.x);
  }
  return -Math.PI / 2;
}

/** Island outlines only change with the islands themselves, not every tick. */
function useOutlines(game: GameState) {
  const key = Object.values(game.islands)
    .map((i) => `${i.id}:${i.position.x}:${i.position.y}:${i.deposits.join('+')}`)
    .join('|');
  return useMemo(() => {
    const result: Record<string, ReturnType<typeof islandOutline>> = {};
    for (const id of Object.keys(game.islands))
      result[id] = islandOutline(game, id, ISLAND_ENLARGE);
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key covers what outlines use
  }, [key]);
}

/** Sea chart in the bottom-left corner: islands, routes, ships, the visible area; click to look there. */
export function Minimap() {
  const game = useGameStore((s) => s.game);
  if (!game) return null;
  return <Chart game={game} />;
}

function Chart({ game }: { game: GameState }) {
  const selection = useGameStore((s) => s.selection);
  const [open, setOpen] = useState(true);
  const outlines = useOutlines(game);
  const canals = new Map(canalPassages(game).map((c) => [c.islandId, c]));

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto flex size-12 items-center justify-center rounded-2xl border border-white/10 bg-sea-950/85 text-2xl shadow-lg backdrop-blur transition-colors hover:bg-sea-900 focus-visible:outline-2 focus-visible:outline-sun-400"
        aria-label="Seekarte einblenden"
        title="Seekarte einblenden"
      >
        🗺️
      </button>
    );
  }

  const bounds = squared(minimapBounds(game));
  const unit = Math.max(bounds.width, bounds.height) / 100;
  const line = SIZE.line * unit;
  const marker = SIZE.marker * unit;
  const grid = Math.max(bounds.width, bounds.height) / 6;
  const home = game.islands[game.world.homeIslandId];
  const islands = Object.values(game.islands).filter((i) => isDiscovered(game, i));
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const point = { x: p.x, y: p.y };
    const islandId = islandAt(game, point);
    if (islandId) select({ kind: 'island', id: islandId });
    lookAt(islandId ? (game.islands[islandId]?.position ?? point) : point);
  };

  return (
    <div className="pointer-events-auto w-40 overflow-hidden rounded-2xl border border-white/10 bg-sea-950/85 shadow-xl backdrop-blur sm:w-60">
      <div className="flex items-center gap-1 border-b border-white/5 px-2 py-0.5">
        <span aria-hidden className="text-sm">
          🧭
        </span>
        <span className="flex-1 truncate text-xs font-semibold tracking-wide text-sand-100">
          Seekarte
        </span>
        {home ? (
          <button
            type="button"
            onClick={() => {
              select({ kind: 'island', id: home.id });
              lookAt(home.position);
            }}
            className="rounded-md px-1 text-sm leading-6 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-sun-400"
            aria-label={`Zur Hauptinsel ${home.name}`}
            title={`Zur Hauptinsel ${home.name}`}
          >
            ⚓
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md px-1.5 text-xs leading-6 text-sand-200/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-sun-400"
          aria-label="Seekarte ausblenden"
          title="Seekarte ausblenden"
        >
          ▾
        </button>
      </div>
      <div className="relative">
        <svg
          viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="block aspect-square w-full cursor-crosshair touch-manipulation select-none"
          role="img"
          aria-label="Seekarte: Klick zeigt diese Stelle der Karte"
          onClick={onClick}
          onClickCapture={(e) => {
            if (courseFromSvg(game, e, HIT_RADIUS, false)) e.stopPropagation();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            courseFromSvg(game, e, HIT_RADIUS, true);
          }}
        >
          <defs>
            <radialGradient id="minimap-fog-hole">
              <stop offset="35%" stopColor="black" />
              <stop offset="100%" stopColor="black" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="minimap-sea" cx="50%" cy="45%" r="75%">
              <stop offset="0%" stopColor="#1f5a78" />
              <stop offset="60%" stopColor="#143e5a" />
              <stop offset="100%" stopColor="#0b2238" />
            </radialGradient>
            <pattern
              id="minimap-grid"
              x={bounds.x}
              y={bounds.y}
              width={grid}
              height={grid}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M ${grid} 0 L 0 0 0 ${grid}`}
                fill="none"
                stroke={SAND}
                strokeOpacity="0.08"
                strokeWidth={line}
              />
            </pattern>
            <pattern
              id="minimap-pirates"
              width={6 * line}
              height={6 * line}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2={6 * line} stroke="#e0473a" strokeWidth={2 * line} />
            </pattern>
          </defs>
          <rect
            x={bounds.x}
            y={bounds.y}
            width={bounds.width}
            height={bounds.height}
            fill="url(#minimap-sea)"
          />
          <rect
            x={bounds.x}
            y={bounds.y}
            width={bounds.width}
            height={bounds.height}
            fill="url(#minimap-grid)"
          />

          {/* Sea currents: a pale band with arrows the way the water flows (static: animating the
              chart repaints it every frame). */}
          {seaCurrents(game).map((current, i) => (
            <g key={`current-${i}`} pointerEvents="none">
              <line
                x1={current.from.x}
                y1={current.from.y}
                x2={current.to.x}
                y2={current.to.y}
                stroke="#7fd6e6"
                strokeOpacity="0.1"
                strokeWidth={current.halfWidth * 2}
                strokeLinecap="round"
              />
              {Array.from(
                { length: Math.max(1, Math.floor(current.length / (40 * line))) },
                (_, k) => {
                  const s = (k + 0.5) * 40 * line;
                  const x = current.from.x + current.dir.x * s;
                  const y = current.from.y + current.dir.y * s;
                  const angle = (Math.atan2(current.dir.y, current.dir.x) * 180) / Math.PI;
                  const a = 3 * line;
                  return (
                    <path
                      key={k}
                      d={`M ${a} 0 L ${-a} ${-a} M ${a} 0 L ${-a} ${a}`}
                      transform={`translate(${x} ${y}) rotate(${angle})`}
                      fill="none"
                      stroke="#a9e9f2"
                      strokeOpacity="0.5"
                      strokeWidth={line * 1.1}
                      strokeLinecap="round"
                    />
                  );
                },
              )}
            </g>
          ))}

          {/* Shallow water around the coasts, like the sand shelf in the 3D view. */}
          {islands.map((island) => {
            const outline = outlines[island.id];
            if (!outline) return null;
            return (
              <g key={`shallow-${island.id}`} pointerEvents="none" strokeLinejoin="round">
                <path
                  d={outline.coast}
                  fill="none"
                  stroke="#4fb6c8"
                  strokeOpacity="0.16"
                  strokeWidth={10 * line}
                />
                <path
                  d={outline.coast}
                  fill="none"
                  stroke="#8fdde0"
                  strokeOpacity="0.28"
                  strokeWidth={4 * line}
                />
              </g>
            );
          })}

          {/* Frozen ports in winter: a broad band of ice along the coast. */}
          {islands
            .filter((island) => isFrozen(game, definitions, island))
            .map((island) => {
              const outline = outlines[island.id];
              if (!outline) return null;
              return (
                <path
                  key={`ice-${island.id}`}
                  d={outline.coast}
                  fill="none"
                  stroke="#eaf6fc"
                  strokeOpacity="0.8"
                  strokeWidth={18 * line}
                  strokeLinejoin="round"
                  pointerEvents="none"
                >
                  <title>Hafen zugefroren</title>
                </path>
              );
            })}

          {/* Pirate hunting grounds: red hatching with a dashed rim; guarded waters in green. */}
          {piratesActive(game)
            ? guardedAreas(game, definitions).map((area, i) => (
                <circle
                  key={`guard-${i}`}
                  cx={area.position.x}
                  cy={area.position.y}
                  r={area.radius}
                  fill="#3fbf7f"
                  fillOpacity="0.08"
                  stroke="#3fbf7f"
                  strokeOpacity="0.5"
                  strokeWidth={line}
                  strokeDasharray={`${2 * line} ${2 * line}`}
                  pointerEvents="none"
                />
              ))
            : null}
          {piratesActive(game)
            ? (game.world.pirateZones ?? []).map((zone) => (
                <g key={zone.id} pointerEvents="none">
                  <title>Piratennest (Stärke {zone.strength})</title>
                  <circle
                    cx={zone.position.x}
                    cy={zone.position.y}
                    r={zoneRadius(zone)}
                    fill="#e0473a"
                    fillOpacity="0.22"
                  />
                  <circle
                    cx={zone.position.x}
                    cy={zone.position.y}
                    r={zoneRadius(zone)}
                    fill="url(#minimap-pirates)"
                    fillOpacity="0.9"
                    stroke="#e0473a"
                    strokeOpacity="0.85"
                    strokeWidth={1.5 * line}
                    strokeDasharray={`${4 * line} ${2 * line}`}
                  />
                  <text
                    x={zone.position.x}
                    y={zone.position.y}
                    fontSize={14 * line}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    ☠️
                  </text>
                </g>
              ))
            : null}

          {Object.values(game.routes).map((route) =>
            route.stops.map((stop, i) => {
              const next = route.stops[(i + 1) % route.stops.length];
              const a = game.islands[stop.islandId];
              const b = next ? game.islands[next.islandId] : undefined;
              if (!a || !b || a.id === b.id) return null;
              const course = seaPath(game, a.position, b.position, a.id, b.id);
              return (
                <polyline
                  key={`${route.id}-${i}`}
                  points={course.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={SAND}
                  strokeOpacity="0.55"
                  strokeWidth={line}
                  strokeDasharray={`${3 * line} ${2.5 * line}`}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              );
            }),
          )}

          {islands.map((island) => {
            const outline = outlines[island.id];
            if (!outline) return null;
            const selected = selection?.kind === 'island' && selection.id === island.id;
            const isHome = game.world.homeIslandId === island.id;
            return (
              <g key={island.id}>
                <title>
                  {island.name}
                  {island.unlocked ? '' : ' (nicht erschlossen)'}
                </title>
                {selected ? (
                  <path
                    d={outline.coast}
                    fill="none"
                    stroke={SUN}
                    strokeWidth={3.2 * line}
                    strokeLinejoin="round"
                  />
                ) : null}
                <g opacity={island.unlocked ? 1 : 0.6}>
                  <path
                    d={outline.coast}
                    fill={outline.sandColor}
                    stroke={NIGHT}
                    strokeOpacity="0.35"
                    strokeWidth={line * 0.6}
                  />
                  <path d={outline.grass} fill={island.unlocked ? outline.grassColor : '#7d8a76'} />
                </g>
                {canals.get(island.id) ? (
                  <line
                    x1={canals.get(island.id)?.a.x}
                    y1={canals.get(island.id)?.a.y}
                    x2={canals.get(island.id)?.b.x}
                    y2={canals.get(island.id)?.b.y}
                    stroke="#3a8fb7"
                    strokeWidth={2.4 * line}
                    strokeLinecap="round"
                    pointerEvents="none"
                  />
                ) : null}
                {isHome ? (
                  <g pointerEvents="none">
                    <circle
                      cx={island.position.x}
                      cy={island.position.y}
                      r={marker * 0.62}
                      fill={NIGHT}
                      fillOpacity="0.75"
                      stroke={SUN}
                      strokeWidth={line * 0.9}
                    />
                    <text
                      x={island.position.x}
                      y={island.position.y + marker * 0.27}
                      textAnchor="middle"
                      fontSize={marker * 0.75}
                      aria-hidden
                    >
                      ⚓
                    </text>
                  </g>
                ) : null}
                {island.unlocked ? null : (
                  <text
                    x={island.position.x + marker * 0.9}
                    y={island.position.y - marker * 0.55}
                    textAnchor="middle"
                    fontSize={marker * 0.6}
                    opacity="0.9"
                    pointerEvents="none"
                    aria-hidden
                  >
                    🔒
                  </text>
                )}
              </g>
            );
          })}

          {/* Fog: veiled sea except where a ship has been and in the ships' sight. */}
          {fogActive(game) && Object.values(game.islands).some((i) => i.discovered === false) ? (
            <g pointerEvents="none">
              <mask id="minimap-fog-mask">
                <rect
                  x={bounds.x}
                  y={bounds.y}
                  width={bounds.width}
                  height={bounds.height}
                  fill="white"
                />
                {(game.world.explored ?? []).map((key) => {
                  const [cx = 0, cy = 0] = key.split(':').map(Number);
                  return (
                    <circle
                      key={`fog-${key}`}
                      cx={(cx + 0.5) * EXPLORE_CELL}
                      cy={(cy + 0.5) * EXPLORE_CELL}
                      r={EXPLORE_CELL * 1.3}
                      fill="url(#minimap-fog-hole)"
                    />
                  );
                })}
                {Object.values(game.ships).map((ship) => {
                  const p = shipPosition(game, ship);
                  return (
                    <circle
                      key={`fog-${ship.id}`}
                      cx={p.x}
                      cy={p.y}
                      r={sightOf(game, definitions, ship)}
                      fill="url(#minimap-fog-hole)"
                    />
                  );
                })}
              </mask>
              <rect
                x={bounds.x}
                y={bounds.y}
                width={bounds.width}
                height={bounds.height}
                fill="#cfd8de"
                fillOpacity="0.7"
                mask="url(#minimap-fog-mask)"
              />
            </g>
          ) : null}

          {/* Fog banks and hurricanes (announced ones dashed, with their track). */}
          {seaFogActive(game)
            ? (game.world.fogBanks ?? []).map((bank) => (
                <g key={bank.id} pointerEvents="none">
                  <title>Nebelbank: Schiffe ohne Radar fahren hier mit halber Kraft</title>
                  <circle
                    cx={bank.position.x}
                    cy={bank.position.y}
                    r={bank.radius}
                    fill="#e6edf1"
                    fillOpacity="0.4"
                  />
                  <text
                    x={bank.position.x}
                    y={bank.position.y}
                    fontSize={12 * line}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    🌁
                  </text>
                </g>
              ))
            : null}
          {hurricanesActive(game)
            ? (game.world.storms ?? []).map((storm) => {
                const raging = storm.activeFromTick <= game.tick;
                const hours = Math.max(
                  0,
                  (storm.expiresTick - Math.max(game.tick, storm.activeFromTick)) / 60,
                );
                return (
                  <g key={storm.id} pointerEvents="none">
                    <title>
                      {raging
                        ? 'Hurrikan: Inseln darunter haben Sturm, Schiffe darin fahren mit halber Kraft'
                        : `Hurrikanwarnung: zieht in ${Math.ceil((storm.activeFromTick - game.tick) / 60)} h los`}
                    </title>
                    <line
                      x1={storm.position.x}
                      y1={storm.position.y}
                      x2={storm.position.x + storm.velocity.x * hours}
                      y2={storm.position.y + storm.velocity.y * hours}
                      stroke="#a55bd6"
                      strokeOpacity="0.7"
                      strokeWidth={2 * line}
                      strokeDasharray={`${4 * line} ${3 * line}`}
                    />
                    <circle
                      cx={storm.position.x}
                      cy={storm.position.y}
                      r={storm.radius}
                      fill="#7a3fb0"
                      fillOpacity={raging ? 0.3 : 0.08}
                      stroke="#a55bd6"
                      strokeWidth={1.5 * line}
                      strokeDasharray={raging ? undefined : `${4 * line} ${2 * line}`}
                    />
                    <text
                      x={storm.position.x}
                      y={storm.position.y}
                      fontSize={16 * line}
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      🌀
                    </text>
                  </g>
                );
              })
            : null}

          {/* Wrecks and flotsam. */}
          {findsActive(game)
            ? (game.world.finds ?? []).map((find) => (
                <g key={find.id} pointerEvents="none">
                  <title>
                    {find.kind === 'wreck'
                      ? 'Wrack: Ein Bergungsschiff, das daneben ankert, hebt es'
                      : 'Treibgut: Ein Schiff, das vorbeifährt, fischt es auf'}
                  </title>
                  <circle
                    cx={find.position.x}
                    cy={find.position.y}
                    r={marker * 0.6}
                    fill={NIGHT}
                    fillOpacity="0.7"
                    stroke={find.kind === 'wreck' ? SUN : '#8fdde0'}
                    strokeWidth={line * 0.8}
                  />
                  <text
                    x={find.position.x}
                    y={find.position.y + marker * 0.25}
                    textAnchor="middle"
                    fontSize={marker * 0.7}
                    aria-hidden
                  >
                    {find.kind === 'wreck' ? '🛳️' : '📦'}
                  </text>
                </g>
              ))
            : null}

          {(() => {
            // Destination of the selected ship's manual course.
            const ship = selection?.kind === 'ship' ? game.ships[selection.id] : undefined;
            if (ship?.location.kind !== 'voyage') return null;
            const to = ship.location.to;
            const here = courseProgress(game, ship);
            const rest = here
              ? [here.position, ...here.path.slice(here.segment + 1)]
              : [shipPosition(game, ship), to];
            return (
              <g pointerEvents="none">
                <polyline
                  points={rest.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={SUN}
                  strokeOpacity="0.8"
                  strokeWidth={line}
                  strokeDasharray={`${2 * line} ${1.5 * line}`}
                />
                <circle
                  cx={to.x}
                  cy={to.y}
                  r={marker * 0.45}
                  fill="none"
                  stroke={SUN}
                  strokeWidth={line * 1.2}
                />
              </g>
            );
          })()}
          {Object.values(game.ships).map((ship) => {
            const p = shipPosition(game, ship);
            const selected = selection?.kind === 'ship' && selection.id === ship.id;
            const sailing = ship.location.kind === 'sailing' || ship.location.kind === 'voyage';
            const docked = ship.location.kind === 'docked';
            const size = (selected ? 1.5 : 1) * SIZE.ship * unit;
            const heading = (shipHeading(game, ship) * 180) / Math.PI;
            // Docked ships sit beside the island's marker instead of on top of it.
            const x = p.x + (docked ? marker * 1.1 : 0);
            const y = p.y + (docked ? -marker * 1.1 : 0);
            return (
              <g
                key={ship.id}
                transform={`translate(${x} ${y}) rotate(${heading})`}
                pointerEvents="none"
              >
                {sailing ? (
                  <path
                    d={`M ${-size * 2.8} 0 L ${-size * 0.9} 0`}
                    stroke={SAND}
                    strokeOpacity="0.5"
                    strokeWidth={line * 0.9}
                    strokeLinecap="round"
                  />
                ) : null}
                <path
                  d={`M ${size} 0 L ${-size * 0.75} ${size * 0.62} L ${-size * 0.45} 0 L ${-size * 0.75} ${-size * 0.62} Z`}
                  fill={SUN}
                  stroke={selected ? '#ffffff' : NIGHT}
                  strokeWidth={line * (selected ? 1.1 : 0.7)}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

          <polygon
            ref={(element) => {
              minimapBridge.footprint = element;
            }}
            fill={SAND}
            fillOpacity="0.07"
            stroke={SAND}
            strokeOpacity="0.85"
            strokeWidth={line * 1.1}
            strokeLinejoin="round"
            pointerEvents="none"
          />
        </svg>
        <Compass wind={tradeWindsActive(game) ? windDirection(game) : null} />
      </div>
    </div>
  );
}

/** Small compass rose in the chart's corner, with the trade wind's direction. */
function Compass({ wind }: { wind: Position | null }) {
  return (
    <svg
      viewBox="-10 -10 20 20"
      className="pointer-events-none absolute top-1.5 right-1.5 size-6 opacity-85 sm:size-8"
      aria-hidden
    >
      <circle
        r="9"
        fill={NIGHT}
        fillOpacity="0.6"
        stroke={SAND}
        strokeOpacity="0.4"
        strokeWidth="0.6"
      />
      <path d="M 0 -7.5 L 2.2 0 L -2.2 0 Z" fill={SUN} />
      <path d="M 0 7.5 L 2.2 0 L -2.2 0 Z" fill={SAND} fillOpacity="0.55" />
      <path
        d="M -7.5 0 L 0 1.4 L 0 -1.4 Z M 7.5 0 L 0 1.4 L 0 -1.4 Z"
        fill={SAND}
        fillOpacity="0.3"
      />
      {wind ? (
        // The wind arrow points where the wind blows.
        <g transform={`rotate(${(Math.atan2(wind.y, wind.x) * 180) / Math.PI})`}>
          <line x1="-6" y1="0" x2="5" y2="0" stroke="#a9e9f2" strokeWidth="1.1" />
          <path d="M 7.5 0 L 4 -2.2 L 4 2.2 Z" fill="#a9e9f2" />
        </g>
      ) : null}
    </svg>
  );
}
