import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { DoubleSide, type Group } from 'three';
import { activeHurricanes, seaFogActive } from '../core/index.ts';
import { useGameStore } from '../state/store.ts';
import { hashString, toWorld, WORLD_SCALE } from './layout.ts';

/*
 * Hazards at sea: fog banks as low, drifting layers of mist; a raging hurricane as a slowly
 * turning spiral of clouds with a dark eye.
 */

function FogBank({ id }: { id: string }) {
  const bank = useGameStore((s) => s.game?.world.fogBanks?.find((f) => f.id === id));
  const group = useRef<Group>(null);
  const seed = hashString(id);
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = (seed % 100) / 50 + clock.elapsedTime * 0.01;
  });
  if (!bank) return null;
  const at = toWorld(bank.position);
  const r = bank.radius * WORLD_SCALE;
  const puffs = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * Math.PI * 2 + (seed % 7);
    const d = i === 0 ? 0 : r * (0.35 + ((seed >> i) % 5) * 0.08);
    return { x: Math.cos(angle) * d, z: Math.sin(angle) * d, s: r * (i === 0 ? 0.7 : 0.45) };
  });
  return (
    <group ref={group} position={[at.x, 0.6, at.z]}>
      {puffs.map((p, i) => (
        <mesh
          key={i}
          renderOrder={4}
          position={[p.x, 0.4 + (i % 3) * 0.3, p.z]}
          scale={[p.s, p.s * 0.2, p.s]}
        >
          <sphereGeometry args={[1, 16, 8]} />
          <meshStandardMaterial
            color="#f4f7f9"
            transparent
            opacity={0.55}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function Hurricane({ id }: { id: string }) {
  const storm = useGameStore((s) => s.game?.world.storms?.find((h) => h.id === id));
  const spin = useRef<Group>(null);
  useFrame((_, delta) => {
    if (spin.current) spin.current.rotation.y -= delta * 0.35;
  });
  if (!storm) return null;
  const at = toWorld(storm.position);
  const r = storm.radius * WORLD_SCALE;
  const arms = 4;
  return (
    <group position={[at.x, 0, at.z]}>
      <group ref={spin}>
        {/* Spiral arms: arcs that get closer to the eye towards the middle. */}
        {Array.from({ length: arms }, (_, a) =>
          Array.from({ length: 7 }, (_, i) => {
            const t = i / 6;
            const angle = (a / arms) * Math.PI * 2 + t * 2.4;
            const d = r * (0.25 + t * 0.7);
            return (
              <mesh
                key={`${a}-${i}`}
                renderOrder={5}
                position={[Math.cos(angle) * d, 2.2 + t * 0.8, Math.sin(angle) * d]}
                rotation={[0, -angle, 0]}
                scale={[r * 0.26, r * 0.06, r * 0.14]}
              >
                <sphereGeometry args={[1, 12, 6]} />
                <meshStandardMaterial
                  color={i < 2 ? '#3f4850' : i < 4 ? '#8a949d' : '#d5dbe0'}
                  transparent
                  opacity={0.75}
                  depthWrite={false}
                  fog={false}
                />
              </mesh>
            );
          }),
        )}
      </group>
      {/* Dark rough sea under the storm and the calm eye. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]} renderOrder={3}>
        <ringGeometry args={[r * 0.12, r, 48]} />
        <meshStandardMaterial
          color="#1d2b36"
          transparent
          opacity={0.5}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function SeaHazards() {
  const fogKey = useGameStore((s) =>
    s.game && seaFogActive(s.game) ? (s.game.world.fogBanks ?? []).map((f) => f.id).join(',') : '',
  );
  const stormKey = useGameStore((s) =>
    s.game
      ? activeHurricanes(s.game)
          .map((h) => h.id)
          .join(',')
      : '',
  );
  return (
    <>
      {fogKey
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <FogBank key={id} id={id} />
        ))}
      {stormKey
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Hurricane key={id} id={id} />
        ))}
    </>
  );
}
