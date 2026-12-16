import type { GameState } from '../core/index.ts';
import { islandStyle } from './islandStyle.ts';
import { centroid, hashString, islandScale, portAngle, WORLD_SCALE } from './layout.ts';
import { coastRadius } from './terrain.ts';

/**
 * Bridge between the minimap (DOM) and the 3D view, like labels.ts: no React state per frame.
 * The minimap draws in game coordinates (island positions); the 3D view converts with WORLD_SCALE.
 */
export const minimapBridge = {
  /** Set by the minimap; the 3D view writes the camera's view of the sea into its points. */
  footprint: null as SVGPolygonElement | null,
  /** Set by the 3D view: moves the camera to look at this point (game coordinates). */
  lookAt: null as ((x: number, y: number) => void) | null,
  /** Point to look at once the port view has been left (the camera then flies there). */
  pending: null as { x: number; y: number } | null,
};

/** Ground points of the four view corners as an SVG points list (game coordinates). */
export function footprintPoints(
  corners: readonly { x: number; z: number }[],
  scale: number,
): string {
  return corners.map((c) => `${Math.round(c.x / scale)},${Math.round(c.z / scale)}`).join(' ');
}

/** Sea around the outermost islands on the minimap (game units). */
const MINIMAP_PADDING = 175;

/** The minimap's view box: all islands plus some sea. */
export function minimapBounds(game: Pick<GameState, 'islands'>): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const positions = Object.values(game.islands).map((i) => i.position);
  if (positions.length === 0) return { x: -100, y: -100, width: 200, height: 200 };
  const xs = positions.map((p) => p.x);
  const ys = positions.map((p) => p.y);
  const x = Math.min(...xs) - MINIMAP_PADDING;
  const y = Math.min(...ys) - MINIMAP_PADDING;
  return {
    x,
    y,
    width: Math.max(...xs) + MINIMAP_PADDING - x,
    height: Math.max(...ys) + MINIMAP_PADDING - y,
  };
}

/** Points around the coast for the minimap outline. */
const OUTLINE_POINTS = 48;

/** An island's coast and grass area as SVG paths in game coordinates, with their colours. */
export interface IslandOutline {
  coast: string;
  grass: string;
  sandColor: string;
  grassColor: string;
}

/**
 * The same coast the 3D island has (shape, growth and the harbour turned towards the
 * archipelago), traced in game coordinates so the minimap matches what is on screen.
 */
export function islandOutline(
  game: GameState,
  id: string,
  /** Drawn larger than true size so small islands stay readable on the chart. */
  enlarge = 1,
): IslandOutline | null {
  const island = game.islands[id];
  if (!island) return null;
  const style = islandStyle(island.deposits, hashString(id), islandScale(game, id));
  const turn = portAngle(island, centroid(game));
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const trace = (ratio: number) => {
    const parts: string[] = [];
    for (let i = 0; i < OUTLINE_POINTS; i++) {
      const angle = -Math.PI + (i / OUTLINE_POINTS) * Math.PI * 2;
      const r = coastRadius(style, angle) * ratio * enlarge;
      const lx = Math.sin(angle) * r;
      const lz = Math.cos(angle) * r;
      // Same turn as the island's group in the 3D view (rotation around the vertical axis).
      const x = island.position.x + (lx * cos + lz * sin) / WORLD_SCALE;
      const y = island.position.y + (-lx * sin + lz * cos) / WORLD_SCALE;
      parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return `${parts.join(' ')}Z`;
  };
  return {
    coast: trace(1),
    grass: trace(style.grassRatio),
    sandColor: style.sand,
    grassColor: style.grass,
  };
}
