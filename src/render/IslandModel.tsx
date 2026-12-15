import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { CylinderGeometry, type BufferGeometry, type Group } from 'three';
import type { BuildingStatus } from '../core/index.ts';
import { decorationRandom, GROUND_Y, ISLAND_RADIUS } from './layout.ts';
import { palette } from './palette.ts';

/** Cylinder with a wobbly outline, so every island has its own silhouette. */
function wobblyCylinder(
  seed: number,
  top: number,
  bottom: number,
  height: number,
  segments: number,
): BufferGeometry {
  const geometry = new CylinderGeometry(top, bottom, height, segments, 1);
  const position = geometry.getAttribute('position');
  const phase = (seed % 1000) / 100;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const angle = Math.atan2(z, x);
    const wobble = 1 + 0.09 * Math.sin(angle * 3 + phase) + 0.05 * Math.sin(angle * 5 + phase * 2);
    position.setX(i, x * wobble);
    position.setZ(i, z * wobble);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function Terrain({
  seed,
  trees,
  muted = false,
}: {
  seed: number;
  trees: number;
  /** Not yet developed: washed-out colours. */
  muted?: boolean;
}) {
  const { sand, grass, treeSpots, hill } = useMemo(() => {
    const random = decorationRandom(seed);
    const spots: [number, number, number][] = [];
    for (let i = 0; i < trees; i++) {
      // Trees on the sides, away from harbour (+z) and building ring.
      const angle =
        (random() - 0.5) * Math.PI * 1.1 + (random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
      const radius = ISLAND_RADIUS * (0.62 + random() * 0.18);
      spots.push([Math.sin(angle) * radius, Math.cos(angle) * radius, 0.7 + random() * 0.5]);
    }
    return {
      sand: wobblyCylinder(seed, ISLAND_RADIUS * 0.98, ISLAND_RADIUS * 1.1, 0.9, 16),
      grass: wobblyCylinder(seed + 7, ISLAND_RADIUS * 0.78, ISLAND_RADIUS * 0.86, 0.35, 14),
      treeSpots: spots,
      hill: { x: (random() - 0.5) * 1.2, scale: 1 + random() * 0.4 },
    };
  }, [seed, trees]);

  return (
    <group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[ISLAND_RADIUS * 1.55, 24]} />
        <meshBasicMaterial color={palette.shallow} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <mesh geometry={sand} position={[0, 0.0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={muted ? palette.mutedSand : palette.sand} flatShading />
      </mesh>
      <mesh geometry={grass} position={[0, 0.58, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={muted ? palette.mutedGrass : palette.grass} flatShading />
      </mesh>
      <mesh
        position={[hill.x, GROUND_Y + 0.3, -ISLAND_RADIUS * 0.55]}
        scale={[1.4 * hill.scale, 0.9 * hill.scale, 1]}
        castShadow
      >
        <icosahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial color={palette.forest} flatShading />
      </mesh>
      {treeSpots.map(([x, z, h], i) => (
        <group key={i} position={[x, GROUND_Y, z]}>
          <mesh position={[0, 0.15, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.07, 0.3, 5]} />
            <meshStandardMaterial color={palette.trunk} flatShading />
          </mesh>
          <mesh position={[0, 0.3 + h / 2, 0]} castShadow>
            <coneGeometry args={[0.32, h, 6]} />
            <meshStandardMaterial color={palette.forest} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Farm() {
  return (
    <group>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[1.2, 0.08, 0.9]} />
        <meshStandardMaterial color={palette.field} flatShading />
      </mesh>
      {[-0.3, 0, 0.3].map((z) => (
        <mesh key={z} position={[0, 0.1, z]}>
          <boxGeometry args={[1.1, 0.05, 0.08]} />
          <meshStandardMaterial color="#b8962f" flatShading />
        </mesh>
      ))}
      <mesh position={[0.5, 0.2, -0.35]} castShadow>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshStandardMaterial color={palette.roof} flatShading />
      </mesh>
    </group>
  );
}

function Mill({ turning }: { turning: boolean }) {
  const blades = useRef<Group>(null);
  useFrame((_, dt) => {
    if (turning && blades.current) blades.current.rotation.z += dt * 1.6;
  });
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 1.1, 8]} />
        <meshStandardMaterial color={palette.wall} flatShading />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <coneGeometry args={[0.3, 0.35, 8]} />
        <meshStandardMaterial color={palette.roof} flatShading />
      </mesh>
      <group ref={blades} position={[0, 1.05, 0.3]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 2]} position={[0, 0, 0]}>
            <boxGeometry args={[0.12, 1.3, 0.02]} />
            <meshStandardMaterial color={palette.plank} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Bakery() {
  return (
    <group>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.7, 0.5, 0.6]} />
        <meshStandardMaterial color={palette.wall} flatShading />
      </mesh>
      <mesh position={[0, 0.68, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.55, 0.38, 4]} />
        <meshStandardMaterial color={palette.roof} flatShading />
      </mesh>
      <mesh position={[0.2, 0.75, -0.12]} castShadow>
        <boxGeometry args={[0.1, 0.35, 0.1]} />
        <meshStandardMaterial color={palette.rock} flatShading />
      </mesh>
    </group>
  );
}

function Box({
  size,
  position,
  color,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={position} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

function Chimney({ x, z, height }: { x: number; z: number; height: number }) {
  return (
    <mesh position={[x, height / 2, z]} castShadow>
      <cylinderGeometry args={[0.06, 0.08, height, 6]} />
      <meshStandardMaterial color={palette.rock} flatShading />
    </mesh>
  );
}

function Heap({ color, x, z }: { color: string; x: number; z: number }) {
  return (
    <mesh position={[x, 0.12, z]} castShadow>
      <coneGeometry args={[0.28, 0.25, 6]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

/** Hut with a jetty and drying racks. */
function Fishery() {
  return (
    <group>
      <Box size={[0.5, 0.35, 0.4]} position={[0, 0.18, 0]} color={palette.wood} />
      <Box size={[0.56, 0.06, 0.46]} position={[0, 0.39, 0]} color={palette.roof} />
      <Box size={[0.15, 0.04, 0.7]} position={[0.35, 0.05, 0.3]} color={palette.plank} />
      <Box size={[0.03, 0.3, 0.5]} position={[-0.38, 0.15, 0]} color={palette.woodDark} />
    </group>
  );
}

/** Factory hall with saw-tooth roof and chimney. */
function Hall({ color, chimney = true }: { color: string; chimney?: boolean }) {
  return (
    <group>
      <Box size={[0.9, 0.42, 0.6]} position={[0, 0.21, 0]} color={color} />
      {[-0.3, 0, 0.3].map((x) => (
        <mesh key={x} position={[x, 0.5, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
          <boxGeometry args={[0.18, 0.18, 0.6]} />
          <meshStandardMaterial color={palette.concrete} flatShading />
        </mesh>
      ))}
      {chimney ? <Chimney x={0.35} z={-0.2} height={1} /> : null}
    </group>
  );
}

function Forestry() {
  return (
    <group>
      <Box size={[0.4, 0.3, 0.35]} position={[-0.2, 0.15, 0]} color={palette.wood} />
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[0.3, 0.07 + i * 0.1, -0.15 + (i % 2) * 0.05]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.05, 0.05, 0.6, 6]} />
          <meshStandardMaterial color={palette.trunk} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Mine({ heap }: { heap: string }) {
  return (
    <group>
      <mesh position={[0, 0.25, 0]} castShadow>
        <dodecahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial color={palette.rock} flatShading />
      </mesh>
      <Box size={[0.25, 0.25, 0.1]} position={[0, 0.13, 0.38]} color={palette.coal} />
      <Box size={[0.05, 0.9, 0.05]} position={[-0.35, 0.45, 0.2]} color={palette.woodDark} />
      <Heap color={heap} x={0.4} z={0.3} />
    </group>
  );
}

function Steelworks({ glowing }: { glowing: boolean }) {
  return (
    <group>
      <Box size={[1, 0.6, 0.7]} position={[0, 0.3, 0]} color={palette.hullSteel} />
      <Chimney x={-0.3} z={-0.2} height={1.5} />
      <Chimney x={0.05} z={-0.2} height={1.5} />
      <mesh position={[0.32, 0.5, 0.36]}>
        <boxGeometry args={[0.2, 0.15, 0.02]} />
        <meshBasicMaterial color={glowing ? '#ff8a2a' : '#4a3a30'} />
      </mesh>
    </group>
  );
}

function ElectronicsFactory() {
  return (
    <group>
      <Box size={[0.95, 0.4, 0.65]} position={[0, 0.2, 0]} color={palette.hullWhite} />
      <Box size={[0.96, 0.1, 0.66]} position={[0, 0.3, 0]} color={palette.glass} />
      <Box size={[0.3, 0.12, 0.3]} position={[0.2, 0.46, -0.1]} color={palette.concrete} />
    </group>
  );
}

export function BuildingModel({ type, status }: { type: string; status: BuildingStatus }) {
  switch (type) {
    case 'farm':
      return <Farm />;
    case 'mill':
      return <Mill turning={status === 'producing'} />;
    case 'bakery':
      return <Bakery />;
    case 'fishery':
      return <Fishery />;
    case 'cannery':
      return <Hall color={palette.wall} />;
    case 'forestry':
      return <Forestry />;
    case 'sawmill':
      return <Hall color={palette.wood} chimney={false} />;
    case 'ironMine':
      return <Mine heap={palette.ore} />;
    case 'coalMine':
      return <Mine heap={palette.coal} />;
    case 'copperMine':
      return <Mine heap={palette.copper} />;
    case 'steelworks':
      return <Steelworks glowing={status === 'producing'} />;
    case 'electronicsFactory':
      return <ElectronicsFactory />;
    default:
      return (
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.6, 0.6, 0.6]} />
          <meshStandardMaterial color={palette.wall} flatShading />
        </mesh>
      );
  }
}
