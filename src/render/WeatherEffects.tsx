import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BufferGeometry, Color, Float32BufferAttribute, type ShaderMaterial } from 'three';
import type { WeatherKind } from '../core/index.ts';
import { decorationRandom } from './layout.ts';
import { palette } from './palette.ts';

const RAIN_HEIGHT = 8.5;
const RAIN_RADIUS = 9;

const rainVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSpeed;
  void main() {
    vec3 p = position;
    p.y = mod(position.y - uTime * aSpeed, ${RAIN_HEIGHT.toFixed(1)});
    p.x += p.y * 0.25;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = 2.2 * uPixelRatio * (30.0 / -view.z);
  }
`;

const rainFragment = /* glsl */ `
  uniform vec3 uColor;
  void main() {
    gl_FragColor = vec4(uColor, 0.55);
  }
`;

/** Rain drops animated entirely on the GPU (no per-frame CPU work). */
function Rain({ count, seed }: { count: number; seed: number }) {
  const material = useRef<ShaderMaterial>(null);
  const { geometry, uniforms } = useMemo(() => {
    const random = decorationRandom(seed);
    const positions: number[] = [];
    const speeds: number[] = [];
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * RAIN_RADIUS;
      positions.push(Math.cos(angle) * radius, random() * RAIN_HEIGHT, Math.sin(angle) * radius);
      speeds.push(6 + random() * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setAttribute('aSpeed', new Float32BufferAttribute(speeds, 1));
    return {
      geometry: geo,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uColor: { value: new Color(palette.rain) },
      },
    };
  }, [count, seed]);
  useFrame((_, dt) => {
    const time = material.current?.uniforms.uTime;
    if (time) time.value += dt;
  });
  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={rainVertex}
        fragmentShader={rainFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </points>
  );
}

function Cloud({ dark, seed }: { dark: boolean; seed: number }) {
  const puffs = useMemo(() => {
    const random = decorationRandom(seed);
    return Array.from({ length: dark ? 6 : 3 }, () => ({
      x: (random() - 0.5) * 8,
      z: (random() - 0.5) * 5.5,
      s: 1.3 + random() * 1.5,
    }));
  }, [dark, seed]);
  return (
    <group position={[0, RAIN_HEIGHT, 0]}>
      {puffs.map((p, i) => (
        <mesh key={i} position={[p.x, 0, p.z]} scale={[p.s * 1.4, p.s * 0.7, p.s]}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            color={dark ? palette.stormCloud : palette.cloud}
            flatShading
            transparent
            opacity={dark ? 0.95 : 0.8}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Weather above one island: light clouds when windy, dark clouds and rain in a storm. */
export function WeatherEffects({
  kind,
  seed,
  rainDrops,
}: {
  kind: WeatherKind;
  seed: number;
  rainDrops: number;
}) {
  if (kind === 'calm') return null;
  return (
    <group>
      <Cloud dark={kind === 'storm'} seed={seed} />
      {kind === 'storm' ? <Rain count={rainDrops} seed={seed} /> : null}
    </group>
  );
}
