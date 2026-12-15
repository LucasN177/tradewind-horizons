import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { initialQuality, readDeviceHints, type QualityLevel } from '../render/quality.ts';
import type { FrameStats } from '../render/WorldView.tsx';
import { focusIsland } from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { Button } from './components/Button.tsx';
import { MapView } from './MapView.tsx';

// The 3D code (three.js) is a separate chunk, so the 2D map and HUD start without waiting for it.
const WorldView = lazy(() =>
  import('../render/WorldView.tsx').then((m) => ({ default: m.WorldView })),
);
const IslandLabels = lazy(() =>
  import('../render/IslandLabels.tsx').then((m) => ({ default: m.IslandLabels })),
);

const DEBUG = new URLSearchParams(window.location.search).has('debug');

function webglAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/** Falls back to the 2D map if the 3D view crashes (e.g. lost WebGL context on old devices). */
class Fallback3D extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    console.error('3D-Ansicht fehlgeschlagen, nutze 2D-Karte', error);
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function PortViewBar() {
  const focus = useGameStore((s) => s.focusIslandId);
  const name = useGameStore((s) => (focus ? s.game?.islands[focus]?.name : undefined));
  if (!focus) return null;
  return (
    <div className="absolute top-2 left-2 z-10 flex items-center gap-2 rounded-lg bg-sea-900/90 px-3 py-1.5 text-sm shadow-lg">
      <span>Hafen {name}</span>
      <Button variant="ghost" className="min-h-7" onClick={() => focusIsland(null)}>
        ← Weltkarte
      </Button>
    </div>
  );
}

function StatsOverlay({ stats, quality }: { stats: FrameStats | null; quality: QualityLevel }) {
  return (
    <div className="pointer-events-none absolute top-2 right-2 z-10 rounded bg-black/70 px-2 py-1 font-mono text-xs text-green-300">
      {stats
        ? `${stats.fps} fps · ${stats.calls} draws · ${Math.round(stats.triangles / 1000)}k tris`
        : '…'}{' '}
      · {quality}
    </div>
  );
}

export function Scene() {
  const graphics = useGameStore((s) => s.settings.graphics);
  const menu = useGameStore((s) => s.screen === 'menu');
  const [hints] = useState(readDeviceHints);
  const [supported] = useState(webglAvailable);
  const [autoLevel, setAutoLevel] = useState<QualityLevel>(() => initialQuality('auto', hints));
  const [stats, setStats] = useState<FrameStats | null>(null);

  if (graphics === '2d' || !supported) return <MapView />;
  const quality = graphics === 'auto' ? autoLevel : initialQuality(graphics, hints);

  return (
    <Fallback3D fallback={<MapView />}>
      <Suspense fallback={<MapView />}>
        <WorldView
          quality={quality}
          adaptiveCeiling={graphics === 'auto' ? initialQuality('auto', hints) : null}
          onQualityChange={setAutoLevel}
          coarsePointer={hints.mobile}
          showcase={menu}
          {...(DEBUG ? { onStats: setStats } : {})}
        />
        {menu ? null : <IslandLabels />}
      </Suspense>
      <PortViewBar />
      {DEBUG ? <StatsOverlay stats={stats} quality={quality} /> : null}
    </Fallback3D>
  );
}
