import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, UniformsLib, UniformsUtils, Vector3, type ShaderMaterial } from 'three';
import { ISLAND_RADIUS, type Vec2 } from './layout.ts';
import { palette } from './palette.ts';

/** Islands whose surroundings get calm, shallow water (shader array size). */
export const MAX_CALM_SPOTS = 16;

const R = ISLAND_RADIUS.toFixed(1);

/** Shared GLSL: distance to the nearest island centre. */
const nearestIsland = /* glsl */ `
  uniform vec3 uCalm[${MAX_CALM_SPOTS}];
  uniform int uCalmCount;
  // Distance to the nearest island centre, shrunk by that island's growth (xy centre, z scale).
  float nearestIsland(vec2 p) {
    float nearest = 1e6;
    for (int i = 0; i < ${MAX_CALM_SPOTS}; i++) {
      if (i >= uCalmCount) break;
      nearest = min(nearest, distance(p, uCalm[i].xy) / uCalm[i].z);
    }
    return nearest;
  }
`;

const vertexShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vHeight;
  #include <fog_pars_vertex>
  ${nearestIsland}

  // One travelling sine wave; adds its height and slope.
  void wave(vec2 p, vec2 dir, float k, float amp, float speed, inout float h, inout vec2 slope) {
    float phase = dot(dir, p) * k + uTime * speed;
    h += sin(phase) * amp;
    slope += dir * (k * amp * cos(phase));
  }

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec2 p = world.xz;
    float h = 0.0;
    vec2 slope = vec2(0.0);
    wave(p, normalize(vec2(1.0, 0.3)), 0.32, 0.10, 1.1, h, slope);
    wave(p, normalize(vec2(-0.4, 1.0)), 0.47, 0.07, 0.9, h, slope);
    wave(p, normalize(vec2(0.8, -0.7)), 0.95, 0.03, 1.7, h, slope);
    wave(p, normalize(vec2(-1.0, -0.2)), 1.60, 0.015, 2.3, h, slope);
    // Sheltered water near the coast, and flat sea far away (no shimmering at the horizon).
    float calm = smoothstep(${R} * 1.2, ${R} * 2.2, nearestIsland(p));
    float far = 1.0 - smoothstep(250.0, 500.0, distance(cameraPosition, world.xyz));
    float k = calm * far;
    h *= k;
    slope *= k;
    world.y += h;
    vHeight = h;
    vWorld = world.xyz;
    vNormal = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uSky;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vHeight;
  #include <fog_pars_fragment>
  ${nearestIsland}

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  vec2 noiseSlope(vec2 p) {
    const float e = 0.15;
    return vec2(noise(p + vec2(e, 0.0)) - noise(p - vec2(e, 0.0)),
                noise(p + vec2(0.0, e)) - noise(p - vec2(0.0, e))) / (2.0 * e);
  }

  void main() {
    vec2 p = vWorld.xz;
    float nearest = nearestIsland(p);

    // Small ripples on top of the big waves; faded out where a pixel covers too much water.
    // The low quality level skips all per-pixel noise (WATER_DETAIL 0).
  #if WATER_DETAIL
    float detail = 1.0 - smoothstep(0.25, 1.2, length(fwidth(p)));
  #else
    float detail = 0.0;
  #endif
  #if WATER_DETAIL
    vec2 ripple = noiseSlope(p * 0.9 + vec2(uTime * 0.25, uTime * 0.12))
                + noiseSlope(p * 1.8 - vec2(uTime * 0.18, -uTime * 0.3)) * 0.5;
  #else
    vec2 ripple = vec2(0.0);
  #endif
    vec3 n = normalize(vNormal + vec3(-ripple.x, 0.0, -ripple.y) * 0.14 * detail);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 sun = normalize(uSunDir);

    // Deep blue on the open sea, turquoise lagoons around the islands.
    float shallow = 1.0 - smoothstep(${R} * 1.0, ${R} * 2.4, nearest);
    vec3 color = mix(uDeep, uMid, 0.25 + smoothstep(-0.12, 0.14, vHeight) * 0.6);
    color = mix(color, uShallow, shallow * 0.65);
    color *= 0.85 + 0.25 * max(dot(n, sun), 0.0);

    // Sky reflection at grazing angles, sun glints on the ripples.
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    color = mix(color, uSky, fresnel * 0.5);
    float facing = max(dot(n, normalize(sun + v)), 0.0);
    color += uSunColor * (pow(facing, 220.0) * 1.2 * detail + pow(facing, 24.0) * 0.06);

  #if WATER_DETAIL
    // Foam on wave crests (the surf along the coast is drawn with each island).
    float crest = smoothstep(0.13, 0.2, vHeight)
      * smoothstep(0.55, 0.9, noise(p * 0.8 + uTime * 0.15)) * detail;
    color = mix(color, uFoam, clamp(crest * 0.3, 0.0, 1.0));
  #endif

    // Clear water near the coast: the sand shelf shimmers through.
    float clear = 1.0 - smoothstep(${R} * 0.95, ${R} * 1.75, nearest);
    gl_FragColor = vec4(color, 1.0 - clear * 0.42);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Animated sea; detail (segments) depends on the quality level. */
export function Water({
  size,
  segments,
  detail,
  calmSpots,
}: {
  size: number;
  segments: number;
  /** Per-pixel ripples, glints and foam (off on the low quality level). */
  detail: boolean;
  /** Island centres in world coordinates (the shader works with world positions). */
  calmSpots: readonly (Vec2 & { scale: number })[];
}) {
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      ...UniformsUtils.clone(UniformsLib.fog),
      uTime: { value: 0 },
      uDeep: { value: new Color(palette.deepWater) },
      uMid: { value: new Color(palette.lightWater) },
      uShallow: { value: new Color(palette.shallow) },
      uFoam: { value: new Color(palette.foam) },
      uSky: { value: new Color(palette.sky) },
      uSunDir: { value: new Vector3(0.55, 0.75, 0.37) },
      uSunColor: { value: new Color(palette.sun) },
      uCalm: {
        value: Array.from({ length: MAX_CALM_SPOTS }, (_, i) => {
          const spot = calmSpots[i];
          return new Vector3(spot?.x ?? 0, spot?.z ?? 0, spot?.scale ?? 1);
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
        // Defines are compiled into the shader: a new material when the level changes.
        key={detail ? 'detail' : 'plain'}
        defines={{ WATER_DETAIL: detail ? 1 : 0 }}
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        fog
        transparent
      />
    </mesh>
  );
}
