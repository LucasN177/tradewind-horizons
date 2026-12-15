import { useMemo } from 'react';
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape } from 'three';
import { palette } from './palette.ts';

/** Hull outline seen from above (bow towards +z after rotation), extruded upwards. */
function hullGeometry(): ExtrudeGeometry {
  const shape = new Shape();
  // Shape y becomes -z after the rotation below, so the bow is drawn at negative y.
  shape.moveTo(-0.25, 0.65);
  shape.lineTo(0.25, 0.65);
  shape.lineTo(0.27, -0.3);
  shape.lineTo(0, -0.78);
  shape.lineTo(-0.27, -0.3);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: false });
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

/** The old wooden cutter: worn hull, small wheelhouse, one mast. */
export function ShipModel({ condition }: { condition: number }) {
  const hull = useMemo(() => hullGeometry(), []);
  const sail = useMemo(() => sailGeometry(), []);
  const worn = condition < 50;
  return (
    <group>
      <mesh geometry={hull} castShadow>
        <meshStandardMaterial color={worn ? palette.woodDark : palette.wood} flatShading />
      </mesh>
      <mesh position={[0, 0.21, 0]}>
        <boxGeometry args={[0.44, 0.02, 1.15]} />
        <meshStandardMaterial color={palette.plank} flatShading />
      </mesh>
      <mesh position={[0, 0.38, -0.38]} castShadow>
        <boxGeometry args={[0.32, 0.3, 0.3]} />
        <meshStandardMaterial color={palette.wall} flatShading />
      </mesh>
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
