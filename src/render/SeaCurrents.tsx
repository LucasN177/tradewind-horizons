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
}

/** Whether a point lies in open water, clear of every island's footprint. */
function openWater(game: GameState, x: number, y: number): boolean {
  for (const island of Object.values(game.islands)) {
    const r = footprintRadius(game, island.id) + 10;
    const dx = island.position.x - x;
    const dy = island.position.y - y;
    if (dx * dx + dy * dy < r * r) return false;
  }
  return true;
}

function CurrentChevrons({ game, currents }: { game: GameState; currents: readonly SeaCurrent[] }) {
  const mesh = useRef<InstancedMesh>(null);
  const shape = useMemo(() => chevronShape(), []);
  const lanes = useMemo<Lane[]>(
    () =>
      currents.flatMap((current) =>
        [-0.45, 0, 0.45].map((k) => ({ current, side: k * current.halfWidth })),
      ),
    [currents],
  );
  const capacity = useMemo(
    () => lanes.reduce((sum, lane) => sum + Math.ceil(lane.current.length / SPACING) + 1, 0),
    [lanes],
  );
  const matrix = useMemo(() => new Matrix4(), []);
  const rotation = useMemo(() => new Matrix4(), []);
  const scale = useMemo(() => new Vector3(), []);

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    let count = 0;
    const drift = (clock.elapsedTime * DRIFT) % SPACING;
    for (const [index, { current, side }] of lanes.entries()) {
      const { dir, from, length } = current;
      // Lanes start staggered so the rows do not line up.
      const start = drift + ((index % 3) * SPACING) / 3;
      const angle = Math.atan2(dir.y, dir.x);
      for (let s = start; s < length; s += SPACING) {
        const x = from.x + dir.x * s - dir.y * side;
        const y = from.y + dir.y * s + dir.x * side;
        if (!openWater(game, x, y)) continue;
        // Fade in and out at both ends of the current.
        const edge = Math.min(1, s / 120, (length - s) / 120);
        const size = 2.4 * Math.max(0.2, edge);
        rotation.makeRotationX(-Math.PI / 2);
        matrix.makeRotationY(-angle).multiply(rotation);
        matrix.scale(scale.set(size, size, 1));
        matrix.setPosition(x * WORLD_SCALE, 0.09, y * WORLD_SCALE);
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
