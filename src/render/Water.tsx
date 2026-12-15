import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, Vector2, type ShaderMaterial } from 'three';
import { ISLAND_RADIUS, type Vec2 } from './layout.ts';
import { palette } from './palette.ts';

/** Islands whose surroundings get calm water (shader array size). */
export const MAX_CALM_SPOTS = 16;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uCalm[${MAX_CALM_SPOTS}];
  uniform int uCalmCount;
  varying float vHeight;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float h = sin(world.x * 0.35 + uTime * 1.1) * 0.09
            + sin(world.z * 0.5 + uTime * 0.8) * 0.07
            + sin((world.x + world.z) * 0.9 + uTime * 1.7) * 0.03;
    // Sheltered water around islands: waves fade out towards the coast and harbour.
    float nearest = 1e6;
    for (int i = 0; i < ${MAX_CALM_SPOTS}; i++) {
      if (i >= uCalmCount) break;
      nearest = min(nearest, distance(world.xz, uCalm[i]));
    }
    h *= smoothstep(${(ISLAND_RADIUS * 1.2).toFixed(1)}, ${(ISLAND_RADIUS * 2.2).toFixed(1)}, nearest);
    world.y += h;
    vHeight = h;
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uLight;
  uniform vec3 uFoam;
  uniform vec3 uSun;
  varying float vHeight;
  varying vec3 vWorld;
  void main() {
    vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    float light = clamp(dot(normal, normalize(uSun)), 0.0, 1.0);
    vec3 color = mix(uDeep, uLight, smoothstep(-0.2, 0.2, vHeight) * 0.6);
    color *= 0.9 + 0.15 * light;
    color = mix(color, uFoam, smoothstep(0.16, 0.19, vHeight) * 0.25);
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** Animated sea; detail (segments) depends on the quality level. */
export function Water({
  size,
  segments,
  calmSpots,
}: {
  size: number;
  segments: number;
  /** Island centres in world coordinates (the shader works with world positions). */
  calmSpots: readonly Vec2[];
}) {
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeep: { value: new Color(palette.deepWater) },
      uLight: { value: new Color(palette.lightWater) },
      uFoam: { value: new Color(palette.foam) },
      uSun: { value: [0.4, 1, 0.3] },
      uCalm: {
        value: Array.from({ length: MAX_CALM_SPOTS }, (_, i) => {
          const spot = calmSpots[i];
          return new Vector2(spot?.x ?? 0, spot?.z ?? 0);
        }),
      },
      uCalmCount: { value: Math.min(calmSpots.length, MAX_CALM_SPOTS) },
    }),
    [calmSpots],
  );
  useFrame((_, dt) => {
    const time = material.current?.uniforms.uTime;
    if (time) time.value += dt;
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
      <planeGeometry args={[size, size, segments, segments]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  );
}
