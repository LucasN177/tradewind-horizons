import { useMemo } from 'react';
import { DoubleSide, type BufferGeometry } from 'three';
import { isFrozen } from '../core/index.ts';
import { definitions } from '../data/index.ts';
import { useGameStore } from '../state/store.ts';
import { Builder, cachedGeometry } from './builder.ts';
import { decorationRandom, hashString, ISLAND_RADIUS, islandScale, toWorld } from './layout.ts';

/*
 * Frozen ports in winter: a pale sheet of ice around the island with drifting floes on it.
 * Floes under the land are hidden by the terrain, so a plain ring around the centre suffices.
 */

const FLOES = 150;

function floes(seed: number, radius: number): BufferGeometry {
  const b = new Builder();
  const random = decorationRandom(seed);
  const colors = ['#f4fbff', '#e3f2fa', '#d2e8f3', '#ffffff'];
  for (let i = 0; i < FLOES; i++) {
    const angle = random() * Math.PI * 2;
    const r = radius * (0.75 + random() * 0.85);
    const size = 0.35 + random() * 0.9;
    b.add(
      random() < 0.5 ? 'cylinder' : 'box',
      colors[i % colors.length] ?? '#ffffff',
      [Math.cos(angle) * r, 0.03 + random() * 0.03, Math.sin(angle) * r],
      [size, 0.08 + random() * 0.06, size * (0.6 + random() * 0.6)],
      [0, random() * Math.PI, 0],
    );
  }
  return b.build();
}

function Ice({ id }: { id: string }) {
  const island = useGameStore((s) => s.game?.islands[id]);
  const scale = useGameStore((s) => (s.game ? islandScale(s.game, id) : 1));
  const radius = ISLAND_RADIUS * scale * 1.15;
  const geometry = useMemo(
    () => cachedGeometry(`ice-${id}-${radius.toFixed(2)}`, () => floes(hashString(id), radius)),
    [id, radius],
  );
  if (!island) return null;
  const at = toWorld(island.position);
  return (
    <group position={[at.x, 0, at.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[radius * 0.6, radius * 1.75, 48]} />
        <meshStandardMaterial
          color="#e6f4fb"
          transparent
          opacity={0.75}
          roughness={0.4}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.35} />
      </mesh>
    </group>
  );
}

/** Ice around every frozen port. */
export function IceFloes() {
  const key = useGameStore((s) => {
    const game = s.game;
    if (!game) return '';
    return Object.values(game.islands)
      .filter((i) => isFrozen(game, definitions, i))
      .map((i) => i.id)
      .sort()
      .join(',');
  });
  return (
    <>
      {key
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Ice key={id} id={id} />
        ))}
    </>
  );
}
