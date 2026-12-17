import { useEffect, useMemo } from 'react';
import { CanvasTexture, LinearFilter } from 'three';
import { EXPLORE_CELL, fogActive, type GameState } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { toWorld, WORLD_SCALE } from './layout.ts';

/*
 * Map fog in the 3D world: a soft veil of mist over the sea that no ship has seen yet.
 * Drawn into one texture from the explored grid (world.explored); it is redrawn when new
 * cells are uncovered.
 */

/** The veil reaches this far beyond the outermost islands (sim units). */
const MARGIN = 600;
/** Sim units per texture pixel. */
const UNITS_PER_PIXEL = 8;
const MAX_TEXTURE = 1024;
/** The veil thins out over this much of its outer margin, so it has no hard square edge. */
const FADE = 450;

/** Uploads the redrawn canvas to the GPU. */
function refresh(texture: CanvasTexture): void {
  texture.needsUpdate = true;
}

function fogShown(game: GameState | null): boolean {
  return (
    game !== null &&
    fogActive(game) &&
    Object.values(game.islands).some((i) => i.discovered === false)
  );
}

function area(game: GameState) {
  const islands = Object.values(game.islands);
  const xs = islands.map((i) => i.position.x);
  const ys = islands.map((i) => i.position.y);
  const minX = Math.min(...xs) - MARGIN;
  const minY = Math.min(...ys) - MARGIN;
  return {
    minX,
    minY,
    width: Math.max(...xs) + MARGIN - minX,
    height: Math.max(...ys) + MARGIN - minY,
  };
}

function FogVeil({ count }: { count: number }) {
  const islandKey = useGameStore((s) => Object.keys(s.game?.islands ?? {}).length);
  const box = useMemo(() => {
    const game = useGameStore.getState().game;
    return game ? area(game) : { minX: 0, minY: 0, width: 1, height: 1 };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when islands change
  }, [islandKey]);
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    const scale = Math.max(UNITS_PER_PIXEL, Math.max(box.width, box.height) / MAX_TEXTURE);
    c.width = Math.ceil(box.width / scale);
    c.height = Math.ceil(box.height / scale);
    return c;
  }, [box]);
  const texture = useMemo(() => {
    const t = new CanvasTexture(canvas);
    t.minFilter = LinearFilter;
    t.magFilter = LinearFilter;
    return t;
  }, [canvas]);
  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    const game = useGameStore.getState().game;
    const ctx = canvas.getContext('2d');
    if (!game || !ctx) return;
    const sx = canvas.width / box.width;
    const sy = canvas.height / box.height;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#c9d5dc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Solid holes on a mask, then cut them out of the fog once, blurred for soft edges.
    const mask = document.createElement('canvas');
    mask.width = canvas.width;
    mask.height = canvas.height;
    const m = mask.getContext('2d');
    if (!m) return;
    m.fillStyle = '#000';
    const r = EXPLORE_CELL * 0.8 * sx;
    for (const key of game.world.explored ?? []) {
      const [cx = 0, cy = 0] = key.split(':').map(Number);
      m.beginPath();
      m.arc(
        ((cx + 0.5) * EXPLORE_CELL - box.minX) * sx,
        ((cy + 0.5) * EXPLORE_CELL - box.minY) * sy,
        r,
        0,
        Math.PI * 2,
      );
      m.fill();
    }
    ctx.globalCompositeOperation = 'destination-out';
    ctx.filter = `blur(${Math.max(2, Math.round(EXPLORE_CELL * 0.45 * sx))}px)`;
    ctx.drawImage(mask, 0, 0);
    ctx.filter = 'none';
    // Thin the veil out towards its border: seen from far away it drifts off instead of ending in a box.
    const fx = FADE * sx;
    const fy = FADE * sy;
    const edges: [number, number, number, number][] = [
      [0, 0, fx, 0],
      [canvas.width, 0, canvas.width - fx, 0],
      [0, 0, 0, fy],
      [0, canvas.height, 0, canvas.height - fy],
    ];
    for (const [x0, y0, x1, y1] of edges) {
      const fade = ctx.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.globalCompositeOperation = 'source-over';
    refresh(texture);
  }, [count, canvas, box, texture]);

  const center = toWorld({ x: box.minX + box.width / 2, y: box.minY + box.height / 2 });
  return (
    <mesh position={[center.x, 1.4, center.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={7}>
      <planeGeometry args={[box.width * WORLD_SCALE, box.height * WORLD_SCALE]} />
      <meshBasicMaterial map={texture} transparent opacity={0.8} depthWrite={false} />
    </mesh>
  );
}

export function FogOfWar() {
  const shown = useGameStore((s) => fogShown(s.game));
  const count = useGameStore((s) => s.game?.world.explored?.length ?? 0);
  return shown ? <FogVeil count={count} /> : null;
}
