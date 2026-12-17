import { canalsActive, canalSide, isDiscovered, weatherAt } from '../core/index.ts';
import { Line, MapControls, PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping,
  Plane,
  Raycaster,
  TOUCH,
  Vector2,
  Vector3,
  type Camera,
  type Group,
} from 'three';
import type { GameState } from '../core/index.ts';
import { definitions } from '../data/index.ts';
import { focusIsland, select } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { BuildingModel } from './BuildingModels.tsx';
import { CourseControl, CourseMarker } from './CourseControl.tsx';
import { Terrain, type Way } from './IslandModel.tsx';
import { islandStyle } from './islandStyle.ts';
import {
  assignPlots,
  occupiedPaths,
  PATH_WIDTH,
  planSettlement,
  ROAD_WIDTH,
} from './settlement.ts';
import { terrainShape } from './terrain.ts';
import { Gulls, Wake } from './life.tsx';
import { Sky } from './Sky.tsx';
import {
  centroid,
  damp,
  fitDistance,
  ISLAND_RADIUS,
  hashString,
  islandScale,
  knownView,
  lerpAngle,
  portAngle,
  islandCourse,
  portPoint,
  shipPlacement,
  toWorld,
  WORLD_SCALE,
  worldExtent,
  type Placement,
  type Vec2,
} from './layout.ts';
import { labelElements } from './labels.ts';
import { footprintPoints, minimapBridge } from './minimap.ts';
import { palette } from './palette.ts';
import { IceFloes } from './IceFloes.tsx';
import { SeaFinds } from './SeaFinds.tsx';
import { SeaCurrents } from './SeaCurrents.tsx';
import { SeaHazards } from './SeaHazards.tsx';
import { FogOfWar } from './FogOfWar.tsx';
import { PirateZones } from './PirateZones.tsx';
import { PortModel } from './PortModel.tsx';
import { QUALITY_PRESETS, lowerQuality, raiseQuality, type QualityLevel } from './quality.ts';
import { ShipModel } from './ShipModel.tsx';
import { Water } from './Water.tsx';
import { WeatherEffects } from './WeatherEffects.tsx';

const LABEL_HEIGHT = 4;
/** Direction towards the sun (light, water glints and the sky agree on it). */
const SUN = new Vector3(0.55, 0.75, 0.37).normalize();

function LabelProjector() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const point = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const game = useGameStore.getState().game;
    if (!game) return;
    for (const [id, element] of labelElements) {
      const island = game.islands[id];
      if (!island) continue;
      const p = toWorld(island.position);
      point.set(p.x, LABEL_HEIGHT, p.z).project(camera);
      const visible = point.z < 1 && Math.abs(point.x) < 1.2 && Math.abs(point.y) < 1.2;
      element.style.display = visible ? '' : 'none';
      element.style.transform = `translate(-50%, -50%) translate(${((point.x + 1) / 2) * size.width}px, ${((1 - point.y) / 2) * size.height}px)`;
    }
  });
  return null;
}

/** Taps that moved further than this (pixels) were drags of the map, not selections. */
const TAP_TOLERANCE = 8;

function isTap(event: ThreeEvent<MouseEvent>): boolean {
  return event.delta <= TAP_TOLERANCE;
}

function berthsOf(game: GameState, islandId: string): number {
  const island = game.islands[islandId];
  return island ? (definitions.ports[island.portLevel]?.berths ?? 1) : 1;
}

/** Placements of all ships, computed once per snapshot (not once per ship per frame). */
const placementCache = { game: null as GameState | null, map: new Map<string, Placement>() };
function placementsFor(game: GameState): Map<string, Placement> {
  if (placementCache.game === game) return placementCache.map;
  const center = centroid(game);
  const map = new Map<string, Placement>();
  for (const ship of Object.values(game.ships)) {
    const islandId = ship.location.kind === 'docked' ? ship.location.islandId : '';
    map.set(ship.id, shipPlacement(game, ship, center, berthsOf(game, islandId)));
  }
  placementCache.game = game;
  placementCache.map = map;
  return map;
}

/** Plot of each building per island, kept while the game runs so nothing moves when one is sold. */
const plotMemory = new Map<string, Map<string, number>>();

/** Roads, plots and paths of an island's settlement for its current buildings. */
function useSettlement(
  id: string,
  seed: number,
  scale: number,
  deposits: string,
  ids: string,
  canal: -1 | 0 | 1,
) {
  const assigned = useMemo(() => {
    const result = assignPlots(ids ? ids.split(',') : [], plotMemory.get(id));
    plotMemory.set(id, result);
    return result;
  }, [id, ids]);
  const count = Math.max(0, ...[...assigned.values()].map((i) => i + 1));
  const settlement = useMemo(() => {
    const style = islandStyle(deposits ? deposits.split(',') : [], seed, scale, canal);
    return planSettlement(terrainShape(style, seed), seed, count);
  }, [seed, scale, deposits, count, canal]);
  const scene = useMemo(() => {
    const used = [...assigned.values()];
    const ways: Way[] = [
      ...settlement.roads.map((points) => ({ points, width: ROAD_WIDTH })),
      ...occupiedPaths(settlement, used).map((points) => ({ points, width: PATH_WIDTH })),
    ];
    const plots = used.flatMap((i) => settlement.plots[i] ?? []);
    return { ways, plots };
  }, [settlement, assigned]);
  return { assigned, settlement, ...scene };
}

function Island({ id, quality }: { id: string; quality: QualityLevel }) {
  // A compact key: the island only re-renders when something visible changes.
  const key = useGameStore((s) => {
    const game = s.game;
    const island = game?.islands[id];
    if (!game || !island) return '';
    const buildings = Object.values(game.buildings)
      .filter((b) => b.islandId === id)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((b) => `${b.id}:${b.type}:${b.status}`)
      .join(',');
    const selected = s.selection?.kind === 'island' && s.selection.id === id;
    return `${island.portLevel}|${weatherAt(game, island)}|${selected ? 1 : 0}|${island.unlocked ? 1 : 0}|${island.storageCapacity}|${Object.keys(island.market).join(',')}|${buildings}`;
  });
  const game = useGameStore.getState().game;
  const island = game?.islands[id];
  const seed = useMemo(() => hashString(id), [id]);
  const scale = useGameStore((s) => (s.game ? islandScale(s.game, id) : 1));
  const buildingIds = useGameStore((s) =>
    Object.values(s.game?.buildings ?? {})
      .filter((b) => b.islandId === id)
      .map((b) => b.id)
      .sort()
      .join(','),
  );
  const canal = useGameStore((s) =>
    s.game && canalsActive(s.game) && s.game.islands[id]?.canal ? canalSide(id) : 0,
  );
  const town = useSettlement(id, seed, scale, island?.deposits.join(',') ?? '', buildingIds, canal);
  if (!game || !island || !key) return null;

  const position = toWorld(island.position);
  const angle = portAngle(island, centroid(game));
  const selected = key.split('|')[2] === '1';
  const buildings = Object.values(game.buildings)
    .filter((b) => b.islandId === id)
    .sort((a, b) => a.id.localeCompare(b.id));
  const preset = QUALITY_PRESETS[quality];

  return (
    <group position={[position.x, 0, position.z]}>
      <group
        rotation={[0, angle, 0]}
        onClick={(e) => {
          if (!isTap(e)) return;
          e.stopPropagation();
          select({ kind: 'island', id });
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          focusIsland(id);
        }}
      >
        <Terrain
          seed={seed}
          trees={preset.trees}
          deposits={island.deposits}
          muted={!island.unlocked}
          weather={weatherAt(game, island)}
          segments={preset.terrainSegments}
          scale={scale}
          selected={selected}
          storageCapacity={island.unlocked ? island.storageCapacity : null}
          marketGoods={island.unlocked ? Object.keys(island.market).join(',') : null}
          ways={island.unlocked ? town.ways : null}
          plots={town.plots}
          canal={canal}
        />
        {island.unlocked ? (
          <PortModel level={island.portLevel} berths={berthsOf(game, id)} />
        ) : null}
        {buildings.map((b) => {
          const plot = town.settlement.plots[town.assigned.get(b.id) ?? -1];
          if (!plot) return null;
          return (
            <group
              key={b.id}
              position={[plot.x, plot.y, plot.z]}
              rotation={[0, plot.heading, 0]}
              scale={plot.scale}
            >
              <BuildingModel type={b.type} status={b.status} />
            </group>
          );
        })}
      </group>
      <WeatherEffects kind={weatherAt(game, island)} seed={seed} rainDrops={preset.rainDrops} />
      {preset.gulls > 0 ? (
        <Gulls
          count={island.unlocked ? preset.gulls : Math.ceil(preset.gulls / 2)}
          seed={seed}
          scale={scale}
        />
      ) : null}
    </group>
  );
}

/** Ship length per class, for the wake (matches ShipModel). */
const SHIP_LENGTH: Record<string, number> = {
  coaster: 1.6,
  multipurpose: 1.85,
  reefer: 1.8,
  feeder: 2.2,
  bulker: 2.3,
  megaBox: 3.1,
  tug: 1.05,
  icebreaker: 1.45,
  research: 1.3,
  salvage: 1.25,
  ferry: 1.95,
  patrol: 1.35,
};

/** Wake strength follows the ship's speed (scene units per second), eased. */
function easeWake(wake: { value: number }, speed: number, dt: number): void {
  const target = Math.min(1, speed / 1.2);
  wake.value += (target - wake.value) * Math.min(1, dt * 2);
}

function Ship({ id, coarse }: { id: string; coarse: boolean }) {
  const key = useGameStore((s) => {
    const ship = s.game?.ships[id];
    if (!ship) return '';
    const selected = s.selection?.kind === 'ship' && s.selection.id === id;
    return `${ship.condition < 50 ? 'worn' : 'ok'}|${selected ? 1 : 0}|${ship.port.status}|${ship.type}`;
  });
  const group = useRef<Group>(null);
  const placed = useRef(false);
  const phase = useMemo(() => (hashString(id) % 628) / 100, [id]);
  const [wake] = useState(() => ({ value: 0 }));

  useFrame(({ clock }, dt) => {
    const g = group.current;
    const game = useGameStore.getState().game;
    if (!g || !game) return;
    const target = placementsFor(game).get(id);
    if (!target) return;
    if (!placed.current) {
      g.position.set(target.x, 0, target.z);
      g.rotation.y = target.heading;
      placed.current = true;
    }
    const k = damp(6, dt);
    const dx = (target.x - g.position.x) * k;
    const dz = (target.z - g.position.z) * k;
    g.position.x += dx;
    g.position.z += dz;
    // Big jumps (fast-forward, a ship appearing) are no sailing: no wake for those.
    const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    easeWake(wake, speed < 20 ? speed : 0, dt);
    g.rotation.y = lerpAngle(g.rotation.y, target.heading, damp(4, dt));
    const stormy = game.ships[id]?.port.status === 'stormbound';
    const t = clock.elapsedTime;
    g.position.y = Math.sin(t * 1.6 + phase) * 0.05;
    g.rotation.z = Math.sin(t * 1.2 + phase) * (stormy ? 0.12 : 0.04);
  });

  if (!key) return null;
  const [wear, selected, , type = 'wooden-cutter'] = key.split('|');
  return (
    <group
      ref={group}
      onClick={(e) => {
        if (!isTap(e)) return;
        e.stopPropagation();
        select({ kind: 'ship', id });
      }}
    >
      <ShipModel type={type} condition={wear === 'worn' ? 0 : 100} />
      <Wake strength={wake} length={SHIP_LENGTH[type] ?? 1.5} />
      {/* Generous invisible hit area, larger on touch screens. */}
      <mesh position={[0, 0.3, 0]}>
        <sphereGeometry args={[coarse ? 1.3 : 0.9, 8, 6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected === '1' ? (
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1, 32]} />
          <meshBasicMaterial color={palette.selected} />
        </mesh>
      ) : null}
    </group>
  );
}

function Routes() {
  const key = useGameStore((s) =>
    Object.values(s.game?.routes ?? {})
      .map((r) => r.stops.map((stop) => stop.islandId).join('>'))
      .join('|'),
  );
  const game = useGameStore.getState().game;
  if (!game || !key) return null;
  const center = centroid(game);
  const segments: Vec2[][] = [];
  for (const route of Object.values(game.routes)) {
    route.stops.forEach((stop, i) => {
      const next = route.stops[(i + 1) % route.stops.length];
      const a = game.islands[stop.islandId];
      const b = next ? game.islands[next.islandId] : undefined;
      if (a && b && a.id !== b.id) segments.push(islandCourse(game, a, b, center));
    });
  }
  return (
    <>
      {segments.map((course, i) => (
        <Line
          key={i}
          points={course.map((p) => [p.x, 0.12, p.z] as [number, number, number])}
          color={palette.foam}
          lineWidth={2}
          dashed
          dashSize={0.6}
          gapSize={0.4}
          transparent
          opacity={0.45}
        />
      ))}
    </>
  );
}

/** The parts of drei's MapControls the camera rig needs. */
interface ControlsLike {
  target: Vector3;
  update(): void;
  addEventListener(type: 'start', listener: () => void): void;
  removeEventListener(type: 'start', listener: () => void): void;
}

/** Camera offset from its target, at least MIN_LOOK_DISTANCE so a jump never lands in close-up. */
const MIN_LOOK_DISTANCE = 25;
function lookOffset(camera: Camera, target: Vector3): Vector3 {
  const offset = camera.position.clone().sub(target);
  if (offset.length() < MIN_LOOK_DISTANCE) offset.setLength(MIN_LOOK_DISTANCE);
  return offset;
}

const VIEW_CORNERS: readonly [number, number][] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
/** Corners above the horizon are cut off this far from the camera (world units); the minimap clips. */
const FOOTPRINT_FAR = 1000;

/** Writes the part of the sea the camera sees into the minimap's frame. */
function MinimapProjector() {
  const camera = useThree((s) => s.camera);
  const tools = useMemo(
    () => ({
      ray: new Raycaster(),
      sea: new Plane(new Vector3(0, 1, 0), 0),
      ndc: new Vector2(),
      hit: new Vector3(),
    }),
    [],
  );
  const last = useRef({ element: null as SVGPolygonElement | null, points: '' });
  useFrame(() => {
    const element = minimapBridge.footprint;
    if (!element) return;
    const corners = VIEW_CORNERS.map(([x, y]) => {
      tools.ndc.set(x, y);
      tools.ray.setFromCamera(tools.ndc, camera);
      const { origin, direction } = tools.ray.ray;
      const flat = Math.hypot(direction.x, direction.z) || 1;
      let reach = FOOTPRINT_FAR;
      if (direction.y < -1e-3 && tools.ray.ray.intersectPlane(tools.sea, tools.hit)) {
        reach = Math.min(reach, Math.hypot(tools.hit.x - origin.x, tools.hit.z - origin.z));
      }
      return {
        x: origin.x + (direction.x / flat) * reach,
        z: origin.z + (direction.z / flat) * reach,
      };
    });
    const points = footprintPoints(corners, WORLD_SCALE);
    if (points !== last.current.points || element !== last.current.element) {
      element.setAttribute('points', points);
      last.current = { element, points };
    }
  });
  return null;
}

/** World view ↔ port view: flies the camera, user input cancels the flight. */
function CameraRig({ extent, showcase }: { extent: number; showcase: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const focus = useGameStore((s) => s.focusIslandId);
  const goal = useRef<{ target: Vector3; position: Vector3 } | null>(null);
  const first = useRef(true);

  useFrame(({ camera: view }) => {
    // Zoomed all the way out over a giant map, the far side must still be drawn.
    const far = Math.max(2000, extent * 8 + 400);
    if (view.far !== far) {
      view.far = far;
      view.updateProjectionMatrix();
    }
  });
  /** The player moved the view (dragging, minimap): a resize then keeps it instead of refitting. */
  const free = useRef(false);
  const shown = useRef({ focus, showcase });

  useEffect(() => {
    const game = useGameStore.getState().game;
    if (!game || !controls) return;
    const viewChanged = shown.current.focus !== focus || shown.current.showcase !== showcase;
    shown.current = { focus, showcase };
    if (viewChanged) free.current = false;
    else if (free.current && !first.current) return;
    const center = centroid(game);
    const island = focus ? game.islands[focus] : undefined;
    let target: Vector3;
    let position: Vector3;
    if (island) {
      const harbour = portPoint(island, center);
      const angle = portAngle(island, center);
      // Look at the quay from the sea side, a little inland so the anchorage is in view too.
      target = new Vector3(harbour.x + Math.sin(angle) * 1.5, 0, harbour.z + Math.cos(angle) * 1.5);
      position = new Vector3(
        harbour.x + Math.sin(angle) * 15,
        10,
        harbour.z + Math.cos(angle) * 15,
      );
    } else if (minimapBridge.pending && !first.current) {
      // Left the port view by a click on the minimap: fly to that spot instead of the overview.
      const spot = toWorld(minimapBridge.pending);
      minimapBridge.pending = null;
      target = new Vector3(spot.x, 0, spot.z);
      position = target.clone().add(lookOffset(camera, controls.target));
      free.current = true;
    } else {
      // Fit the known islands (plus their harbours and some sea) into the current viewport.
      const view = knownView(game);
      const aspect = size.width / Math.max(1, size.height);
      const distance = fitDistance(view.extent + 12 * ISLAND_RADIUS, 40, aspect) * 1.05;
      target = new Vector3(view.center.x, 0, view.center.z);
      position = new Vector3(view.center.x, distance * 0.85, view.center.z + distance * 0.5);
    }
    if (first.current) {
      controls.target.copy(target);
      camera.position.copy(position);
      controls.update();
      first.current = false;
      return;
    }
    goal.current = { target, position };
    // Leaving the menu (showcase) flies back from wherever the slow turn ended.
  }, [focus, controls, camera, extent, size.width, size.height, showcase]);

  useEffect(() => {
    if (!controls) return;
    minimapBridge.lookAt = (x, y) => {
      const spot = toWorld({ x, y });
      const target = new Vector3(spot.x, 0, spot.z);
      goal.current = { target, position: target.clone().add(lookOffset(camera, controls.target)) };
      free.current = true;
    };
    return () => {
      minimapBridge.lookAt = null;
    };
  }, [controls, camera]);

  useEffect(() => {
    if (!controls) return;
    const cancel = () => {
      goal.current = null;
      free.current = true;
    };
    controls.addEventListener('start', cancel);
    return () => controls.removeEventListener('start', cancel);
  }, [controls]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = damp(3.5, dt);
    controls.target.lerp(g.target, k);
    camera.position.lerp(g.position, k);
    controls.update();
    if (
      camera.position.distanceTo(g.position) < 0.05 &&
      controls.target.distanceTo(g.target) < 0.05
    ) {
      goal.current = null;
    }
  });
  return null;
}

export interface FrameStats {
  fps: number;
  calls: number;
  triangles: number;
}

/** Reports frame rate and draw statistics twice a second (debug overlay). */
function PerfProbe({ onStats }: { onStats: (stats: FrameStats) => void }) {
  const gl = useThree((s) => s.gl);
  const acc = useRef({ frames: 0, time: 0 });
  useFrame((_, dt) => {
    acc.current.frames += 1;
    acc.current.time += dt;
    if (acc.current.time < 0.5) return;
    onStats({
      fps: Math.round(acc.current.frames / acc.current.time),
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    });
    acc.current = { frames: 0, time: 0 };
  });
  return null;
}

export interface WorldViewProps {
  quality: QualityLevel;
  /** Lower the level automatically when frames drop ("auto" setting) and raise it up to this ceiling again. */
  adaptiveCeiling: QualityLevel | null;
  onQualityChange: (level: QualityLevel) => void;
  onStats?: (stats: FrameStats) => void;
  coarsePointer: boolean;
  /** Main menu backdrop: the camera turns slowly and ignores input. */
  showcase?: boolean;
}

export function WorldView({
  quality,
  adaptiveCeiling,
  onQualityChange,
  onStats,
  coarsePointer,
  showcase = false,
}: WorldViewProps) {
  const touchRotate = useGameStore((s) => s.settings.touchRotate);
  // Positions too: a new game can have islands with the same ids in other places.
  const islandKey = useGameStore((s) =>
    Object.values(s.game?.islands ?? {})
      .map((i) => `${i.id}:${i.position.x}:${i.position.y}`)
      .sort()
      .join(','),
  );
  const visibleKey = useGameStore((s) => {
    const game = s.game;
    if (!game) return '';
    return Object.values(game.islands)
      .filter((i) => isDiscovered(game, i))
      .map((i) => i.id)
      .sort()
      .join(',');
  });
  // Positions too: a new game can have islands with the same ids in other places.
  const calmKey = useGameStore((s) => {
    const game = s.game;
    if (!game) return '';
    return Object.values(game.islands)
      .filter((i) => isDiscovered(game, i))
      .map((i) => `${i.id}:${i.position.x}:${i.position.y}:${i.size ?? 1}`)
      .sort()
      .join(',');
  });
  const shipKey = useGameStore((s) =>
    Object.keys(s.game?.ships ?? {})
      .sort()
      .join(','),
  );
  const extent = useMemo(() => {
    const game = useGameStore.getState().game;
    return game ? worldExtent(game) : 20;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when islands change
  }, [islandKey]);
  const preset = QUALITY_PRESETS[quality];
  // Antialiasing is fixed when the WebGL context is created: with automatic quality it follows the
  // ceiling, so stepping down never rebuilds the canvas (that reset the camera mid-zoom).
  const antialias = adaptiveCeiling ? QUALITY_PRESETS[adaptiveCeiling].antialias : preset.antialias;
  // Once automatic quality has stepped down it stays there: stepping back up re-tessellated every
  // island and toggled shadows, so the picture jumped back and forth while zooming.
  const declined = useRef(false);
  const calmSpots = useMemo(() => {
    const game = useGameStore.getState().game;
    return game
      ? Object.values(game.islands)
          .filter((i) => isDiscovered(game, i))
          .map((i) => ({
            ...toWorld(i.position),
            // The lagoon grows slower than the island, or big islands drown the sea in shallows.
            scale: 1 + (islandScale(game, i.id) - 1) * 0.6,
          }))
      : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when islands change
  }, [calmKey]);
  const center = useMemo(() => {
    const game = useGameStore.getState().game;
    return game ? centroid(game) : { x: 0, z: 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when islands change
  }, [islandKey]);

  return (
    <Canvas
      // Antialiasing is fixed when the WebGL context is created, so switching it needs a new canvas.
      key={antialias ? 'aa' : 'no-aa'}
      shadows={preset.shadows}
      dpr={[1, preset.maxDpr]}
      gl={{
        antialias,
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      camera={{ fov: 40, near: 0.5, far: 2000, position: [0, 60, 50] }}
      onPointerMissed={(e) => {
        if (e.type === 'click') select(null);
      }}
      className="touch-none"
      aria-label="3D-Weltkarte"
    >
      <color attach="background" args={[palette.sky]} />
      <Sky sunDirection={SUN} />
      <fog attach="fog" args={[palette.sky, extent * 1.6 + 60, extent * 4 + 180]} />
      <hemisphereLight args={['#d6e8f7', '#6b6a4a', 1.05]} />
      <directionalLight
        position={[center.x + SUN.x * 70, SUN.y * 70, center.z + SUN.z * 70]}
        color={palette.sun}
        intensity={2.1}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        castShadow={preset.shadows}
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-extent}
        shadow-camera-right={extent}
        shadow-camera-top={extent}
        shadow-camera-bottom={-extent}
        shadow-camera-far={200}
      >
        <object3D attach="target" position={[center.x, 0, center.z]} />
      </directionalLight>

      <group position={[center.x, 0, center.z]}>
        <Water
          size={extent * 6 + 200}
          segments={preset.waterSegments}
          detail={preset.waterDetail}
          calmSpots={calmSpots}
        />
      </group>
      {visibleKey
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Island key={id} id={id} quality={quality} />
        ))}
      <SeaCurrents />
      <Routes />
      <PirateZones />
      <IceFloes />
      <SeaFinds />
      <SeaHazards />
      <FogOfWar />
      {showcase ? null : <CourseMarker />}
      {showcase ? null : <CourseControl />}
      {shipKey
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Ship key={id} id={id} coarse={coarsePointer} />
        ))}

      <MapControls
        makeDefault
        enableDamping
        // Touch: one finger moves the map, two fingers zoom and move. Turning with two fingers
        // made the map spin while zooming on tablets, so it is opt-in (settings).
        touches={{ ONE: TOUCH.PAN, TWO: touchRotate ? TOUCH.DOLLY_ROTATE : TOUCH.DOLLY_PAN }}
        rotateSpeed={0.6}
        enabled={!showcase}
        autoRotate={showcase}
        autoRotateSpeed={0.35}
        maxPolarAngle={1.25}
        minDistance={5}
        maxDistance={extent * 3 + 80}
      />
      <CameraRig extent={extent} showcase={showcase} />
      {showcase ? null : <MinimapProjector />}
      <LabelProjector />
      {adaptiveCeiling ? (
        <PerformanceMonitor
          flipflops={4}
          onDecline={() => {
            // Background tabs and hidden panes are throttled by the browser: not the device's fault.
            if (document.visibilityState !== 'visible') return;
            const lower = lowerQuality(quality);
            if (!lower) return;
            declined.current = true;
            onQualityChange(lower);
          }}
          onIncline={() => {
            if (declined.current) return;
            const higher = raiseQuality(quality, adaptiveCeiling);
            if (higher) onQualityChange(higher);
          }}
        />
      ) : null}
      {onStats ? <PerfProbe onStats={onStats} /> : null}
    </Canvas>
  );
}
