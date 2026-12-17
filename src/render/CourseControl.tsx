import { isDiscovered } from '../core/index.ts';
import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Plane, Raycaster, Vector2, Vector3, type Group } from 'three';
import type { GameState, ShipTarget } from '../core/index.ts';
import { select, setCourse } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import {
  alongCourse,
  centroid,
  ISLAND_RADIUS,
  islandScale,
  shipCourse,
  toWorld,
  WORLD_SCALE,
} from './layout.ts';
import { palette } from './palette.ts';

/** Right-clicks that moved further than this (pixels) turned the camera instead. */
const CLICK_TOLERANCE = 8;
/** A click this close to an island's centre (in island radii) means its harbour. */
const ISLAND_HIT = 1.25;

const sea = new Plane(new Vector3(0, 1, 0), 0);
const raycaster = new Raycaster();
const ndc = new Vector2();
const hit = new Vector3();

/** Island harbour or open-water point under a screen position, in game terms. */
function targetAt(
  game: GameState,
  camera: Parameters<Raycaster['setFromCamera']>[1],
  element: HTMLElement,
  clientX: number,
  clientY: number,
): ShipTarget | null {
  const rect = element.getBoundingClientRect();
  ndc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(ndc, camera);
  if (!raycaster.ray.intersectPlane(sea, hit)) return null;
  let best: string | null = null;
  let bestRatio = ISLAND_HIT;
  for (const island of Object.values(game.islands)) {
    if (!isDiscovered(game, island)) continue;
    const p = toWorld(island.position);
    const ratio =
      Math.hypot(p.x - hit.x, p.z - hit.z) / (ISLAND_RADIUS * islandScale(game, island.id));
    if (ratio < bestRatio) {
      best = island.id;
      bestRatio = ratio;
    }
  }
  if (best) return { kind: 'island', islandId: best };
  return {
    kind: 'point',
    position: { x: Math.round(hit.x / WORLD_SCALE), y: Math.round(hit.z / WORLD_SCALE) },
  };
}

/**
 * Manual courses: with a ship selected, a right-click on the map sends it there (an island's
 * harbour or open water). On touch screens "Kurs setzen" in the ship panel arms the next tap.
 */
export function CourseControl() {
  const camera = useThree((s) => s.camera);
  const element = useThree((s) => s.gl.domElement);

  useEffect(() => {
    const down = { x: 0, y: 0 };
    const target = (event: MouseEvent) => {
      const game = useGameStore.getState().game;
      return game ? targetAt(game, camera, element, event.clientX, event.clientY) : null;
    };
    const onPointerDown = (event: PointerEvent) => {
      down.x = event.clientX;
      down.y = event.clientY;
    };
    const moved = (event: MouseEvent) =>
      Math.hypot(event.clientX - down.x, event.clientY - down.y) > CLICK_TOLERANCE;
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      if (moved(event)) return;
      const selection = useGameStore.getState().selection;
      if (selection?.kind !== 'ship') return;
      const course = target(event);
      if (course) setCourse(course);
    };
    const onClick = (event: MouseEvent) => {
      const { plottingCourse, selection } = useGameStore.getState();
      if (!plottingCourse || selection?.kind !== 'ship' || moved(event)) return;
      const course = target(event);
      if (!course) return;
      setCourse(course);
      // The same tap also reaches the 3D scene and may select an island or nothing: keep the ship.
      const shipId = selection.id;
      window.setTimeout(() => select({ kind: 'ship', id: shipId }), 0);
    };
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('contextmenu', onContextMenu);
    element.addEventListener('click', onClick);
    return () => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('contextmenu', onContextMenu);
      element.removeEventListener('click', onClick);
    };
  }, [camera, element]);

  return null;
}

/** Destination of the selected ship's manual course: a marker buoy and a dashed line to it. */
export function CourseMarker() {
  const key = useGameStore((s) => {
    const game = s.game;
    if (!game || s.selection?.kind !== 'ship') return '';
    const ship = game.ships[s.selection.id];
    if (!ship || ship.location.kind !== 'voyage') return '';
    const location = ship.location;
    const course = shipCourse(game, ship, centroid(game));
    if (!course) return '';
    const t = location.totalTicks > 0 ? location.elapsedTicks / location.totalTicks : 1;
    const here = alongCourse(course, t);
    // The rest of the course, from where the ship is now.
    return [here, ...course.slice(here.segment + 1)]
      .map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`)
      .join(';');
  });
  const buoy = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = buoy.current;
    if (!g) return;
    g.position.y = Math.sin(clock.elapsedTime * 2) * 0.08;
    g.rotation.y = clock.elapsedTime * 0.8;
  });
  if (!key) return null;
  const points = key.split(';').map((p) => {
    const [x = 0, z = 0] = p.split(',').map(Number);
    return [x, 0.15, z] as [number, number, number];
  });
  const [ex = 0, , ez = 0] = points[points.length - 1] ?? [];
  return (
    <group>
      <Line
        points={points}
        color={palette.selected}
        lineWidth={2}
        dashed
        dashSize={0.8}
        gapSize={0.6}
        transparent
        opacity={0.8}
      />
      <group position={[ex, 0, ez]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
          <ringGeometry args={[0.9, 1.15, 32]} />
          <meshBasicMaterial color={palette.selected} transparent opacity={0.85} />
        </mesh>
        <group ref={buoy}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.22, 0.3, 0.5, 12]} />
            <meshStandardMaterial color="#e04a3a" />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.7, 6]} />
            <meshStandardMaterial color="#3a2a1a" />
          </mesh>
          <mesh position={[0.18, 1.02, 0]}>
            <boxGeometry args={[0.32, 0.2, 0.02]} />
            <meshStandardMaterial color={palette.selected} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
