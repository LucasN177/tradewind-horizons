import type { GameState } from '../core/index.ts';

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
const MINIMAP_PADDING = 90;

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
