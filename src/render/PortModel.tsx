import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { BERTH_SPACING, decorationRandom, PORT_DISTANCE } from './layout.ts';
import { palette } from './palette.ts';

/** Quay edge in local island coordinates (harbour faces +z). */
const QUAY_FRONT = PORT_DISTANCE + 0.15;

function quayWidth(berths: number): number {
  return berths * BERTH_SPACING + 0.6;
}

function Jetty({ berths }: { berths: number }) {
  const width = quayWidth(berths) - 0.3;
  return (
    <group>
      <mesh position={[0, 0.32, QUAY_FRONT - 0.7]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 0.08, 1.3]} />
        <meshStandardMaterial color={palette.plank} flatShading />
      </mesh>
      <mesh position={[0, 0.32, QUAY_FRONT - 0.1]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.08, 0.32]} />
        <meshStandardMaterial color={palette.plank} flatShading />
      </mesh>
      {[-width / 2 + 0.1, width / 2 - 0.1].map((x) => (
        <mesh key={x} position={[x, 0.15, QUAY_FRONT + 0.03]}>
          <cylinderGeometry args={[0.05, 0.05, 0.5, 5]} />
          <meshStandardMaterial color={palette.woodDark} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Quay({ berths, depth }: { berths: number; depth: number }) {
  return (
    <mesh position={[0, 0.2, QUAY_FRONT - depth / 2]} castShadow receiveShadow>
      <boxGeometry args={[quayWidth(berths), 0.45, depth]} />
      <meshStandardMaterial color={palette.concrete} flatShading />
    </mesh>
  );
}

function JibCrane({ x }: { x: number }) {
  return (
    <group position={[x, 0.42, QUAY_FRONT - 0.5]}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[0.35, 0.25, 0.35]} />
        <meshStandardMaterial color={palette.steel} flatShading />
      </mesh>
      <mesh position={[0, 0.75, 0.45]} rotation={[-0.75, 0, 0]} castShadow>
        <boxGeometry args={[0.07, 0.07, 1.7]} />
        <meshStandardMaterial color={palette.steel} flatShading />
      </mesh>
    </group>
  );
}

function GantryCrane({ x }: { x: number }) {
  const leg = [0.08, 1.6, 0.08] as const;
  return (
    <group position={[x, 0.42, QUAY_FRONT - 0.6]}>
      {[-0.35, 0.35].flatMap((lx) =>
        [-0.45, 0.45].map((lz) => (
          <mesh key={`${lx}${lz}`} position={[lx, 0.8, lz]} castShadow>
            <boxGeometry args={leg} />
            <meshStandardMaterial color={palette.gantry} flatShading />
          </mesh>
        )),
      )}
      {/* Two boom rails reaching out over the ship, with a trolley. */}
      {[-0.35, 0.35].map((lx) => (
        <mesh key={lx} position={[lx, 1.65, 0.6]} castShadow>
          <boxGeometry args={[0.08, 0.1, 2.6]} />
          <meshStandardMaterial color={palette.gantry} flatShading />
        </mesh>
      ))}
      {[-0.45, 0.45].map((lz) => (
        <mesh key={lz} position={[0, 1.6, lz]}>
          <boxGeometry args={[0.78, 0.08, 0.08]} />
          <meshStandardMaterial color={palette.gantry} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 1.55, 1.3]}>
        <boxGeometry args={[0.3, 0.15, 0.25]} />
        <meshStandardMaterial color={palette.steel} flatShading />
      </mesh>
    </group>
  );
}

function ContainerStacks({ berths }: { berths: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const boxes = useMemo(() => {
    const random = decorationRandom(berths * 97 + 13);
    const list: { x: number; y: number; z: number; color: string }[] = [];
    const width = quayWidth(berths) - 1;
    for (let x = -width / 2; x <= width / 2; x += 0.62) {
      for (const z of [QUAY_FRONT - 1.5, QUAY_FRONT - 1.85]) {
        const height = 1 + Math.floor(random() * 3);
        for (let level = 0; level < height; level++) {
          list.push({
            x,
            y: 0.55 + level * 0.26,
            z,
            color:
              palette.containers[Math.floor(random() * palette.containers.length)] ?? '#c0392b',
          });
        }
      }
    }
    return list;
  }, [berths]);

  useLayoutEffect(() => {
    const target = mesh.current;
    if (!target) return;
    const dummy = new Object3D();
    const color = new Color();
    boxes.forEach((box, i) => {
      dummy.position.set(box.x, box.y, box.z);
      dummy.updateMatrix();
      target.setMatrixAt(i, dummy.matrix);
      target.setColorAt(i, color.set(box.color));
    });
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor) target.instanceColor.needsUpdate = true;
  }, [boxes]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, boxes.length]} castShadow>
      <boxGeometry args={[0.58, 0.25, 0.3]} />
      <meshStandardMaterial flatShading />
    </instancedMesh>
  );
}

/** Harbour by expansion level: jetty → quay with mobile crane → break-bulk terminal → container terminal. */
export function PortModel({ level, berths }: { level: number; berths: number }) {
  const cranes = Array.from({ length: berths }, (_, i) => (i - (berths - 1) / 2) * BERTH_SPACING);
  if (level <= 0) return <Jetty berths={berths} />;
  if (level === 1) {
    return (
      <group>
        <Quay berths={berths} depth={1.3} />
        <JibCrane x={cranes[0] ?? 0} />
      </group>
    );
  }
  if (level === 2) {
    return (
      <group>
        <Quay berths={berths} depth={1.8} />
        {cranes.map((x) => (
          <JibCrane key={x} x={x} />
        ))}
        <mesh position={[0, 0.8, QUAY_FRONT - 1.4]} castShadow>
          <boxGeometry args={[quayWidth(berths) * 0.6, 0.75, 0.7]} />
          <meshStandardMaterial color={palette.wall} flatShading />
        </mesh>
      </group>
    );
  }
  return (
    <group>
      <Quay berths={berths} depth={2.2} />
      {cranes.map((x) => (
        <GantryCrane key={x} x={x} />
      ))}
      <ContainerStacks berths={berths} />
    </group>
  );
}
