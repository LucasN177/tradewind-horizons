import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  UniformsLib,
  UniformsUtils,
  type Group,
  type ShaderMaterial,
} from 'three';
import { decorationRandom, ISLAND_RADIUS } from './layout.ts';

const smokeVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aPhase;
  varying float vAge;
  void main() {
    float age = fract(uTime * 0.22 + aPhase);
    vec3 p = position;
    p.y += age * 1.6;
    p.x += age * age * 0.9 + sin(uTime + aPhase * 6.0) * 0.06 * age;
    p.z += sin(aPhase * 12.0) * 0.12 * age;
    vAge = age;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = (6.0 + age * 22.0) * uPixelRatio * (12.0 / -view.z);
  }
`;

const smokeFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAge;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float alpha = (1.0 - smoothstep(0.2, 0.5, d)) * (1.0 - vAge) * smoothstep(0.0, 0.08, vAge) * 0.55;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/** Puffs rising from a chimney, animated on the GPU. */
export function Smoke({
  position,
  color = '#e9e6df',
  seed = 1,
}: {
  position: [number, number, number];
  color?: string;
  seed?: number;
}) {
  const material = useRef<ShaderMaterial>(null);
  const { geometry, uniforms } = useMemo(() => {
    const random = decorationRandom(seed);
    const count = 14;
    const positions: number[] = [];
    const phases: number[] = [];
    for (let i = 0; i < count; i++) {
      positions.push((random() - 0.5) * 0.05, 0, (random() - 0.5) * 0.05);
      phases.push(i / count + random() * 0.03);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new Float32BufferAttribute(phases, 1));
    return {
      geometry: geo,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uColor: { value: new Color(color) },
      },
    };
  }, [color, seed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }) => {
    const time = material.current?.uniforms.uTime;
    if (time) time.value = clock.elapsedTime;
  });
  return (
    <points geometry={geometry} position={position} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={smokeVertex}
        fragmentShader={smokeFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </points>
  );
}

/** A gull: two swept wings; flapping scales the wing tips up and down. */
function gullGeometry(): BufferGeometry {
  const geo = new BufferGeometry();
  // prettier-ignore
  const v = [
    // left wing
    0, 0, 0.08,  -0.42, 0.06, -0.08,  0, 0, -0.06,
    // right wing
    0, 0, 0.08,  0, 0, -0.06,  0.42, 0.06, -0.08,
  ];
  geo.setAttribute('position', new Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}

const GULL = gullGeometry();

interface Gull {
  radius: number;
  height: number;
  speed: number;
  phase: number;
  flap: number;
}

/** Gulls circling above an island. */
export function Gulls({ count, seed, scale = 1 }: { count: number; seed: number; scale?: number }) {
  const group = useRef<Group>(null);
  const gulls = useMemo<Gull[]>(() => {
    const random = decorationRandom(seed ^ 0x9e3779b9);
    return Array.from({ length: count }, () => ({
      radius: ISLAND_RADIUS * scale * (0.6 + random() * 0.9),
      height: 3.2 + random() * 2.5,
      speed: (0.25 + random() * 0.2) * (random() < 0.5 ? -1 : 1),
      phase: random() * Math.PI * 2,
      flap: 5 + random() * 3,
    }));
  }, [count, seed, scale]);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    gulls.forEach((gull, i) => {
      const bird = g.children[i];
      if (!bird) return;
      const a = gull.phase + t * gull.speed;
      // Slightly elliptic, drifting circle with a gentle rise and fall.
      bird.position.set(
        Math.sin(a) * gull.radius,
        gull.height + Math.sin(t * 0.5 + gull.phase) * 0.4,
        Math.cos(a) * gull.radius * 0.8,
      );
      bird.rotation.y = a + (gull.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      bird.rotation.z = gull.speed > 0 ? -0.25 : 0.25;
      // Flap in bursts, glide in between.
      const flapping = Math.sin(t * 0.7 + gull.phase) > 0.2;
      bird.scale.y = flapping ? Math.sin(t * gull.flap + gull.phase) * 2.2 : 0.6;
    });
  });

  return (
    <group ref={group}>
      {gulls.map((_, i) => (
        <mesh key={i} geometry={GULL}>
          <meshStandardMaterial color="#f4f4f0" side={2} flatShading />
        </mesh>
      ))}
    </group>
  );
}

const surfVertex = /* glsl */ `
  attribute float aEdge;
  attribute float aAngle;
  varying float vEdge;
  varying vec2 vRound;
  #include <fog_pars_vertex>
  void main() {
    vEdge = aEdge;
    vRound = vec2(sin(aAngle), cos(aAngle));
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const surfFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFoam;
  uniform float uStrength;
  varying float vEdge;
  varying vec2 vRound;
  #include <fog_pars_fragment>
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    // Waves roll in towards the beach and run out on the sand.
    float n = noise(vRound * 9.0 + uTime * 0.15);
    float wave = fract(uTime * 0.18 + n * 0.35);
    float line = 1.0 - smoothstep(0.0, 0.14, abs(vEdge - (1.0 - wave)));
    float wash = 1.0 - smoothstep(0.1, 0.45, vEdge);
    float speckle = 0.55 + 0.45 * noise(vRound * 40.0 + vec2(vEdge * 6.0, uTime * 0.4));
    float fade = 1.0 - smoothstep(0.7, 1.0, vEdge);
    float alpha = clamp(line * 0.75 + wash * 0.55, 0.0, 1.0) * speckle * fade * uStrength;
    gl_FragColor = vec4(uFoam, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Animated surf along an island's coast. */
export function Surf({ geometry, strength = 1 }: { geometry: BufferGeometry; strength?: number }) {
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      ...UniformsUtils.clone(UniformsLib.fog),
      uTime: { value: 0 },
      uFoam: { value: new Color('#f4fbf9') },
      uStrength: { value: strength },
    }),
    [strength],
  );
  useFrame(({ clock }) => {
    const u = material.current?.uniforms;
    if (u?.uTime) u.uTime.value = clock.elapsedTime;
  });
  return (
    <mesh geometry={geometry} renderOrder={1}>
      <shaderMaterial
        ref={material}
        vertexShader={surfVertex}
        fragmentShader={surfFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        fog
      />
    </mesh>
  );
}

const wakeVertex = /* glsl */ `
  varying vec2 vUv;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const wakeFragment = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    // The plane lies behind the stern: uv.y runs away from the ship, so along = 1 at the stern.
    float along = 1.0 - vUv.y;
    float x = vUv.x - 0.5;
    float spread = mix(0.48, 0.1, along);
    // Two diverging arms (the Kelvin wedge) and churned water right behind the stern.
    float arms = 1.0 - smoothstep(0.0, 0.05 + 0.04 * (1.0 - along), abs(abs(x) - spread * 0.9));
    float churn = (1.0 - smoothstep(0.0, 0.12 + 0.1 * (1.0 - along), abs(x))) * smoothstep(0.2, 1.0, along);
    float n = noise(vec2(x * 18.0, along * 14.0 + uTime * 1.5));
    float alpha = (arms * 0.6 + churn * 0.75) * (0.45 + 0.55 * n) * smoothstep(0.0, 0.6, along) * uStrength;
    gl_FragColor = vec4(vec3(0.96, 0.99, 0.98), alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Foam wake behind a ship; `strength` follows the ship's speed (0 = at rest). */
export function Wake({ strength, length }: { strength: { value: number }; length: number }) {
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      ...UniformsUtils.clone(UniformsLib.fog),
      uTime: { value: 0 },
      uStrength: strength,
    }),
    [strength],
  );
  useFrame(({ clock }) => {
    const u = material.current?.uniforms;
    if (u?.uTime) u.uTime.value = clock.elapsedTime;
  });
  const wakeLength = length * 3.2;
  return (
    <mesh
      position={[0, -0.02, -length * 0.45 - wakeLength / 2]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={1}
    >
      <planeGeometry args={[length * 1.4, wakeLength]} />
      <shaderMaterial
        ref={material}
        vertexShader={wakeVertex}
        fragmentShader={wakeFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        fog
      />
    </mesh>
  );
}
