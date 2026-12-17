import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { DoubleSide, Matrix4, Shape, Vector3, type InstancedMesh } from 'three';
import { footprintRadius, seaCurrents, type GameState, type SeaCurrent } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { WORLD_SCALE } from './layout.ts';

/*
 * Sea currents (trade winds feature): rows of pale chevrons drifting the way the water flows, only
 * in open water, so the player can see where a ship rides faster.
 */

/** Distance between chevrons along a current (game units). */
const SPACING = 60;
/** Game units the chevrons drift per second. */
const DRIFT = 18;

/** A flat V pointing along +x, a little over one world unit wide. */
function chevronShape(): Shape {
  const shape = new Shape();
  shape.moveTo(0.55, 0);
  shape.lineTo(-0.35, 0.5);
  shape.lineTo(-0.15, 0);
  shape.lineTo(-0.35, -0.5);
  shape.closePath();
  return shape;
}

interface Lane {
  current: SeaCurrent;
  /** Offset across the current (game units). */
  side: number;
  /** Stretches along the lane (from–to, game units) that cross an island: no chevrons there. */
  land: [number, number][];
}

/** Where a lane crosses island footprints, as stretches along it (worked out once per world). */
function landOnLane(game: GameState, current: SeaCurrent, side: number): [number, number][] {
  const { dir, from } = current;
  const startX = from.x - dir.y * side;
  const startY = from.y + dir.x * side;
  const land: [number, number][] = [];
  for (const island of Object.values(game.islands)) {
    const r = footprintRadius(game, island.id) + 10;
    const dx = island.position.x - startX;
    const dy = island.position.y - startY;
    const along = dx * dir.x + dy * dir.y;
    const across = dx * -dir.y + dy * dir.x;
    if (Math.abs(across) >= r) continue;
    const half = Math.sqrt(r * r - across * across);
    land.push([along - half, along + half]);
  }
  return land;
}

function CurrentChevrons({ game, currents }: { game: GameState; currents: readonly SeaCurrent[] }) {
  const mesh = useRef<InstancedMesh>(null);
  const shape = useMemo(() => chevronShape(), []);
  const lanes = useMemo<Lane[]>(
    () =>
      currents.flatMap((current) =>
        [-0.45, 0, 0.45].map((k) => {
          const side = k * current.halfWidth;
          return { current, side, land: landOnLane(game, current, side) };
        }),
      ),
    // The currents only change with the islands, and so does the land on them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currents],
  );
  const capacity = useMemo(
    () => lanes.reduce((sum, lane) => sum + Math.ceil(lane.current.length / SPACING) + 1, 0),
    [lanes],
  );
  const matrix = useMemo(() => new Matrix4(), []);
  const scale = useMemo(() => new Vector3(), []);
  // Each lane's chevrons all point the same way: lie flat, then turn along the current.
  const turns = useMemo(
    () =>
      lanes.map(({ current }) =>
        new Matrix4()
          .makeRotationY(-Math.atan2(current.dir.y, current.dir.x))
          .multiply(new Matrix4().makeRotationX(-Math.PI / 2)),
      ),
    [lanes],
  );

  useFrame(({ clock, camera }) => {
    const m = mesh.current;
    if (!m) return;
    let count = 0;
    const drift = (clock.elapsedTime * DRIFT) % SPACING;
    // Only around the camera: far away they are too small to see (giant maps have thousands).
    const cx = camera.position.x / WORLD_SCALE;
    const cy = camera.position.z / WORLD_SCALE;
    const reach = (camera.position.y * 3 + 80) / WORLD_SCALE;
    for (const [index, { current, side, land }] of lanes.entries()) {
      const { dir, from, length } = current;
      const startX = from.x - dir.y * side;
      const startY = from.y + dir.x * side;
      const along = (cx - startX) * dir.x + (cy - startY) * dir.y;
      const across = (cx - startX) * -dir.y + (cy - startY) * dir.x;
      if (Math.abs(across) >= reach) continue;
      const half = Math.sqrt(reach * reach - across * across);
      // Lanes start staggered so the rows do not line up.
      const offset = drift + ((index % 3) * SPACING) / 3;
      const first = offset + Math.max(0, Math.ceil((along - half - offset) / SPACING)) * SPACING;
      const last = Math.min(length, along + half);
      const turn = turns[index];
      if (!turn) continue;
      for (let s = first; s < last && count < capacity; s += SPACING) {
        if (land.some(([a, b]) => s > a && s < b)) continue;
        // Fade in and out at both ends of the current.
        const edge = Math.min(1, s / 120, (length - s) / 120);
        const size = 2.4 * Math.max(0.2, edge);
        matrix.copy(turn).scale(scale.set(size, size, 1));
        matrix.setPosition(
          (startX + dir.x * s) * WORLD_SCALE,
          0.09,
          (startY + dir.y * s) * WORLD_SCALE,
        );
        m.setMatrixAt(count++, matrix);
      }
    }
    m.count = count;
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, capacity]} renderOrder={2}>
      <shapeGeometry args={[shape]} />
      <meshBasicMaterial
        color="#d9f6fb"
        transparent
        opacity={0.38}
        depthWrite={false}
        side={DoubleSide}
      />
    </instancedMesh>
  );
}

export function SeaCurrents() {
  const game = useGameStore((s) => s.game);
  // The same list as long as the islands stay put (cached in the core).
  const currents = game ? seaCurrents(game) : [];
  if (!game || currents.length === 0) return null;
  return <CurrentChevrons game={game} currents={currents} />;
}
