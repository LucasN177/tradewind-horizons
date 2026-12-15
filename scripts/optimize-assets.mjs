// Optimizes 3D models for the web: assets/models/*.glb|gltf → public/models/*.glb
// Meshopt geometry compression (decoder ships with three.js, works offline – no Draco WASM from a CDN)
// and WebP textures capped at 1024 px. Run with: pnpm assets
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const SOURCE = 'assets/models';
const TARGET = 'public/models';
const CLI = '@gltf-transform/cli@4.5.1';

const files = readdirSync(SOURCE).filter((f) =>
  ['.glb', '.gltf'].includes(extname(f).toLowerCase()),
);
if (files.length === 0) {
  console.log(`Keine Modelle in ${SOURCE} gefunden.`);
  process.exit(0);
}
mkdirSync(TARGET, { recursive: true });

let failed = false;
for (const file of files) {
  const input = join(SOURCE, file);
  const output = join(TARGET, `${basename(file, extname(file))}.glb`);
  const result = spawnSync(
    'pnpm',
    [
      'dlx',
      CLI,
      'optimize',
      input,
      output,
      '--compress',
      'meshopt',
      '--texture-compress',
      'webp',
      '--texture-size',
      '1024',
    ],
    { stdio: 'inherit', shell: process.platform === 'win32' },
  );
  if (result.status !== 0) {
    failed = true;
    continue;
  }
  const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
  console.log(`${file}: ${kb(statSync(input).size)} → ${kb(statSync(output).size)}`);
}
process.exit(failed ? 1 : 0);
