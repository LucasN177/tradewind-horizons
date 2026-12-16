import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BackSide, Color, Vector3, type Mesh, type ShaderMaterial } from 'three';
import { palette } from './palette.ts';

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always at the far plane
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += noise(p) * a; p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float up = max(dir.y, 0.0);
    // Hazy horizon, deeper blue overhead.
    vec3 color = mix(uHorizon, uZenith, pow(up, 0.55));
    // Warm glow around the sun.
    float sun = max(dot(dir, normalize(uSunDir)), 0.0);
    color += uSunColor * (pow(sun, 8.0) * 0.18 + pow(sun, 300.0) * 0.8);
    // Soft fair-weather clouds drifting high up, fading towards the horizon.
    vec2 uv = dir.xz / max(dir.y, 0.08) * 1.2 + vec2(uTime * 0.004, uTime * 0.002);
    float cloud = smoothstep(0.52, 0.8, fbm(uv)) * smoothstep(0.04, 0.3, dir.y);
    color = mix(color, vec3(1.0), cloud * 0.55);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Sky dome around the camera: gradient, sun glow and drifting clouds. */
export function Sky({ sunDirection }: { sunDirection: Vector3 }) {
  const mesh = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uZenith: { value: new Color(palette.zenith) },
      uHorizon: { value: new Color(palette.sky) },
      uSunColor: { value: new Color(palette.sun) },
      uSunDir: { value: sunDirection.clone() },
      uTime: { value: 0 },
    }),
    [sunDirection],
  );
  useFrame(({ camera, clock }) => {
    mesh.current?.position.copy(camera.position);
    const time = material.current?.uniforms.uTime;
    if (time) time.value = clock.elapsedTime;
  });
  return (
    <mesh ref={mesh} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[100, 32, 16]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        side={BackSide}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}
