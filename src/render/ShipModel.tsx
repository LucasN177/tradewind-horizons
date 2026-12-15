import { useMemo, type ReactNode } from 'react';
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape } from 'three';
import { palette } from './palette.ts';

/**
 * Hull outline seen from above (bow towards -z after rotation), extruded upwards.
 * length/width scale the cutter's proportions; bluntness widens the bow for cargo ships.
 */
function hullGeometry(
  length: number,
  width: number,
  depth: number,
  bluntness: number,
): ExtrudeGeometry {
  const shape = new Shape();
  const w = 0.25 * width;
  // Shape y becomes -z after the rotation below, so the bow is drawn at negative y.
  shape.moveTo(-w, 0.65 * length);
  shape.lineTo(w, 0.65 * length);
  shape.lineTo(w * 1.08, -0.3 * length);
  shape.lineTo(w * bluntness, -0.78 * length);
  shape.lineTo(-w * bluntness, -0.78 * length);
  shape.lineTo(-w * 1.08, -0.3 * length);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -0.08, 0);
  return geometry;
}

function sailGeometry(): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([0, 0.3, 0, 0, 1.25, 0, 0, 0.35, -0.75], 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

function Part({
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

/** The old wooden cutter: worn hull, small wheelhouse, one mast. */
function Cutter({ worn }: { worn: boolean }) {
  const hull = useMemo(() => hullGeometry(1, 1, 0.28, 0), []);
  const sail = useMemo(() => sailGeometry(), []);
  return (
    <group>
      <mesh geometry={hull} castShadow>
        <meshStandardMaterial color={worn ? palette.woodDark : palette.wood} flatShading />
      </mesh>
      <Part size={[0.44, 0.02, 1.15]} position={[0, 0.21, 0]} color={palette.plank} />
      <Part size={[0.32, 0.3, 0.3]} position={[0, 0.38, -0.38]} color={palette.wall} />
      <mesh position={[0, 0.75, 0.15]} castShadow>
        <cylinderGeometry args={[0.025, 0.03, 1.1, 5]} />
        <meshStandardMaterial color={palette.woodDark} flatShading />
      </mesh>
      <mesh geometry={sail} position={[0, 0, 0.15]} castShadow>
        <meshStandardMaterial color={palette.sail} side={2} flatShading />
      </mesh>
    </group>
  );
}

/** Steel ships share a hull and an aft superstructure; cargo varies by class. */
function SteelShip({
  length,
  width,
  hullColor,
  worn,
  children,
}: {
  length: number;
  width: number;
  hullColor: string;
  worn: boolean;
  children?: ReactNode;
}) {
  const hull = useMemo(() => hullGeometry(length, width, 0.3, 0.35), [length, width]);
  const stern = 0.65 * length;
  return (
    <group>
      <mesh geometry={hull} castShadow>
        <meshStandardMaterial color={worn ? palette.rock : hullColor} flatShading />
      </mesh>
      <Part
        size={[0.5 * width - 0.04, 0.02, 1.35 * length]}
        position={[0, 0.23, -0.05 * length]}
        color={palette.concrete}
      />
      {/* Superstructure and funnel at the stern. */}
      <Part
        size={[0.42 * width, 0.36, 0.28]}
        position={[0, 0.42, stern - 0.2]}
        color={palette.hullWhite}
      />
      <Part size={[0.08, 0.2, 0.1]} position={[0, 0.7, stern - 0.15]} color={palette.hullRed} />
      {children}
    </group>
  );
}

function Containers({ length, width, rows }: { length: number; width: number; rows: number }) {
  const stacks: [number, number, number, string][] = [];
  const columns = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const color = palette.containers[(r * 3 + c * 2) % palette.containers.length] ?? '#888';
      const z = -0.75 * length + 0.35 + r * 0.26;
      const x = (c - 0.5) * 0.2 * width;
      stacks.push([x, z, (r + c) % 2 ? 2 : 1, color]);
    }
  }
  return (
    <group>
      {stacks.map(([x, z, height, color], i) => (
        <Part
          key={i}
          size={[0.18 * width, 0.12 * height, 0.24]}
          position={[x, 0.24 + 0.06 * height, z]}
          color={color}
        />
      ))}
    </group>
  );
}

/** Ship model by class (see src/data/ships.ts); worn ships look shabby. */
export function ShipModel({ type, condition }: { type: string; condition: number }) {
  const worn = condition < 50;
  switch (type) {
    case 'coaster':
      return (
        <SteelShip length={1.15} width={1.1} hullColor={palette.hullSteel} worn={worn}>
          <Part size={[0.3, 0.12, 0.6]} position={[0, 0.3, -0.2]} color={palette.hullRed} />
        </SteelShip>
      );
    case 'multipurpose':
      return (
        <SteelShip length={1.3} width={1.2} hullColor={palette.hullRed} worn={worn}>
          <Part size={[0.34, 0.1, 0.9]} position={[0, 0.29, -0.25]} color={palette.hullSteel} />
          {[-0.55, 0.05].map((z) => (
            <group key={z} position={[0.12, 0.24, z]}>
              <Part size={[0.05, 0.6, 0.05]} position={[0, 0.3, 0]} color={palette.steel} />
              <mesh position={[-0.12, 0.55, 0]} rotation={[0, 0, -0.9]} castShadow>
                <boxGeometry args={[0.03, 0.45, 0.03]} />
                <meshStandardMaterial color={palette.steel} flatShading />
              </mesh>
            </group>
          ))}
        </SteelShip>
      );
    case 'reefer':
      return (
        <SteelShip length={1.25} width={1.1} hullColor={palette.hullWhite} worn={worn}>
          <Part size={[0.4, 0.22, 0.95]} position={[0, 0.35, -0.25]} color={palette.hullWhite} />
          <Part size={[0.41, 0.04, 0.96]} position={[0, 0.3, -0.25]} color={palette.glass} />
        </SteelShip>
      );
    case 'feeder':
      return (
        <SteelShip length={1.5} width={1.3} hullColor={palette.gantry} worn={worn}>
          <Containers length={1.5} width={1.3} rows={5} />
        </SteelShip>
      );
    default:
      return <Cutter worn={worn} />;
  }
}
