import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { BufferGeometry, Group } from 'three';
import { findsActive } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { Builder, cachedGeometry } from './builder.ts';
import { hashString, toWorld } from './layout.ts';

/*
 * Wrecks and flotsam at sea: a half-sunken freighter with a mast and an oil sheen,
 * or a raft of crates, barrels and a buoy that bob in the waves.
 */

function wreck(): BufferGeometry {
  const b = new Builder();
  // Hull lying on its side, bow up out of the water.
  b.add('box', '#5b3a2e', [0, 0.1, 0], [0.7, 0.42, 2.1], [0.32, 0.2, 0.5]);
  b.add('box', '#3a2a22', [0.06, 0.32, 0.3], [0.5, 0.06, 1.2], [0.32, 0.2, 0.5]);
  b.add('box', '#8a6a4a', [-0.1, 0.36, -0.2], [0.42, 0.3, 0.4], [0.32, 0.2, 0.5]);
  // Broken mast and a rusty funnel.
  b.add('cylinder', '#4a3a2e', [0.2, 0.7, 0.35], [0.05, 1.1, 0.05], [0.2, 0, 0.7]);
  b.add('cylinder', '#7a3b25', [-0.25, 0.55, -0.35], [0.18, 0.4, 0.2], [0.3, 0, 0.5]);
  // Oil sheen and debris on the water.
  b.add('cylinder16', '#2a3a44', [0, 0.005, 0], [2.6, 0.01, 2.2]);
  for (const [x, z] of [
    [0.9, 0.6],
    [-0.8, -0.7],
    [0.6, -1.0],
  ] as const)
    b.add('box', '#7a5a3a', [x, 0.03, z], [0.25, 0.05, 0.12], [0, x, 0]);
  return b.build();
}

function flotsam(): BufferGeometry {
  const b = new Builder();
  const crates: [number, number, number, string][] = [
    [0, 0, 0, '#b48a5a'],
    [0.32, 0.1, 0.12, '#9c7444'],
    [-0.28, -0.2, 0.2, '#c9a06a'],
    [0.05, 0.3, -0.3, '#a05a2a'],
  ];
  for (const [x, z, r, c] of crates) b.add('box', c, [x, 0.06, z], [0.24, 0.16, 0.24], [0, r, 0]);
  b.add('cylinder', '#6b4a2b', [-0.1, 0.06, 0.42], [0.16, 0.24, 0.16], [Math.PI / 2, 0.4, 0]);
  b.add('cylinder', '#2c6e9b', [0.45, 0.06, -0.25], [0.16, 0.24, 0.16], [Math.PI / 2, -0.6, 0]);
  // Orange buoy with a little flag.
  b.add('ball', '#e67e22', [-0.45, 0.08, -0.15], [0.18, 0.18, 0.18]);
  b.add('cylinder', '#2f3338', [-0.45, 0.28, -0.15], [0.015, 0.3, 0.015]);
  b.add('box', '#e8e2d0', [-0.4, 0.38, -0.15], [0.1, 0.06, 0.01]);
  return b.build();
}

function Find({ id }: { id: string }) {
  const find = useGameStore((s) => s.game?.world.finds?.find((f) => f.id === id));
  const group = useRef<Group>(null);
  const phase = (hashString(id) % 628) / 100;
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g || find?.kind !== 'flotsam') return;
    const t = clock.elapsedTime + phase;
    g.position.y = Math.sin(t * 1.3) * 0.05;
    g.rotation.z = Math.sin(t * 0.9) * 0.08;
    g.rotation.y = phase + t * 0.05;
  });
  if (!find) return null;
  const at = toWorld(find.position);
  const geometry =
    find.kind === 'wreck'
      ? cachedGeometry('find-wreck', wreck)
      : cachedGeometry('find-flotsam', flotsam);
  return (
    <group position={[at.x, 0, at.z]}>
      <group ref={group} rotation={[0, phase, 0]}>
        <mesh geometry={geometry} castShadow>
          <meshStandardMaterial vertexColors flatShading roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}

export function SeaFinds() {
  const key = useGameStore((s) =>
    s.game && findsActive(s.game) ? (s.game.world.finds ?? []).map((f) => f.id).join(',') : '',
  );
  return (
    <>
      {key
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Find key={id} id={id} />
        ))}
    </>
  );
}
