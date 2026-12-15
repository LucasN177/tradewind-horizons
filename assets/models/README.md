# Quellmodelle

Hier liegen die unoptimierten 3D-Modelle (`.glb`/`.gltf`, z. B. aus Blender exportiert).

```powershell
pnpm assets
```

optimiert alle Modelle nach `public/models/` (Meshopt-Kompression, WebP-Texturen bis 1024 px). Details und Budgets: [docs/10-grafik.md](../../docs/10-grafik.md).

Bis echte Modelle vorliegen, baut das Spiel alle Objekte prozedural im Code (`src/render/*Model.tsx`).
