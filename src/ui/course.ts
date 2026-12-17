import { isDiscovered } from '../core/index.ts';
import type { GameState, ShipTarget } from '../core/index.ts';
import { setCourse } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';

/** Island harbour or open-water point under a mouse event on an SVG map in game coordinates. */
export function svgTarget(
  game: GameState,
  event: { currentTarget: SVGSVGElement; clientX: number; clientY: number },
  islandRadius: number,
): ShipTarget | null {
  const matrix = event.currentTarget.getScreenCTM();
  if (!matrix) return null;
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  let best: string | null = null;
  let bestDistance = islandRadius;
  for (const island of Object.values(game.islands)) {
    if (!isDiscovered(game, island)) continue;
    const d = Math.hypot(island.position.x - p.x, island.position.y - p.y);
    if (d < bestDistance) {
      best = island.id;
      bestDistance = d;
    }
  }
  if (best) return { kind: 'island', islandId: best };
  return { kind: 'point', position: { x: Math.round(p.x), y: Math.round(p.y) } };
}

/**
 * Sends the selected ship to where an SVG map was clicked, if a ship is selected and either the
 * click was a right-click or course plotting is armed. Returns whether a course was set.
 */
export function courseFromSvg(
  game: GameState,
  event: { currentTarget: SVGSVGElement; clientX: number; clientY: number },
  islandRadius: number,
  rightClick: boolean,
): boolean {
  const { selection, plottingCourse } = useGameStore.getState();
  if (selection?.kind !== 'ship' || (!rightClick && !plottingCourse)) return false;
  const target = svgTarget(game, event, islandRadius);
  return target ? setCourse(target) : false;
}
