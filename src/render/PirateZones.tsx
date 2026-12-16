import { Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { piratesActive, zoneRadius } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { hashString, toWorld, WORLD_SCALE } from './layout.ts';
import { PirateShip } from './ShipModel.tsx';

/** Dashed circle on the water. */
function rim(radius: number): [number, number, number][] {
  const points: [number, number, number][] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    points.push([Math.cos(a) * radius, 0, Math.sin(a) * radius]);
  }
  return points;
}

/** One hunting ground: red water, a dashed rim and a schooner cruising inside. */
function Zone({ id }: { id: string }) {
  const key = useGameStore((s) => {
    const zone = s.game?.world.pirateZones?.find((z) => z.id === id);
    return zone ? `${zone.position.x}|${zone.position.y}|${zoneRadius(zone)}` : '';
  });
  const group = useRef<Group>(null);
  const ship = useRef<Group>(null);
  const placed = useRef(false);
  const phase = useMemo(() => (hashString(id) % 628) / 100, [id]);
  const [x = '0', y = '0', r = '0'] = key.split('|');
  const target = toWorld({ x: Number(x), y: Number(y) });
  const radius = Number(r) * WORLD_SCALE;
  const points = useMemo(() => rim(radius), [radius]);
  const inner = useMemo(() => rim(radius * 0.94), [radius]);

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    if (!placed.current) {
      g.position.set(target.x, 0, target.z);
      placed.current = true;
    }
    // Zones drift once a day: glide there instead of jumping.
    const k = Math.min(1, dt * 1.5);
    g.position.x += (target.x - g.position.x) * k;
    g.position.z += (target.z - g.position.z) * k;
    const s = ship.current;
    if (s) {
      const a = clock.elapsedTime * 0.05 + phase;
      const orbit = radius * 0.45;
      s.position.set(
        Math.cos(a) * orbit,
        Math.sin(clock.elapsedTime * 1.4 + phase) * 0.05,
        Math.sin(a) * orbit,
      );
      // Bow along the direction of travel (tangent of the circle).
      s.rotation.y = -a;
      s.rotation.z = Math.sin(clock.elapsedTime * 1.1 + phase) * 0.05;
    }
  });

  if (!key) return null;
  return (
    <group ref={group}>
      <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[radius, 64]} />
        <meshBasicMaterial color="#b3261e" transparent opacity={0.15} depthWrite={false} />
      </mesh>
      <group position={[0, 0.2, 0]}>
        <Line
          points={points}
          color="#e0473a"
          lineWidth={3.5}
          dashed
          renderOrder={3}
          dashSize={0.9}
          gapSize={0.6}
          transparent
          opacity={0.85}
        />
        <Line points={inner} color="#e0473a" lineWidth={1} transparent opacity={0.35} />
      </group>
      <group ref={ship} scale={1.3}>
        <PirateShip />
      </group>
    </group>
  );
}

/** All pirate hunting grounds, while pirates are on in an endless game. */
export function PirateZones() {
  const ids = useGameStore((s) =>
    s.game && piratesActive(s.game)
      ? (s.game.world.pirateZones ?? []).map((z) => z.id).join(',')
      : '',
  );
  return (
    <>
      {ids
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Zone key={id} id={id} />
        ))}
    </>
  );
}
