import { useOnlineStatus } from './useOnlineStatus.ts';

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari
    ('standalone' in navigator && (navigator as { standalone?: boolean }).standalone === true)
  );
}

export function App() {
  const online = useOnlineStatus();
  const standalone = isStandalone();

  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-6 p-6 text-center">
      <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="size-24" />
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Tradewind Horizons</h1>
      <p className="max-w-md text-sand-200/80">
        Projektgerüst (Meilenstein 0). Hier entsteht eine Wirtschafts- und Logistiksimulation.
      </p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-xl bg-sea-900 px-6 py-4 text-sm">
        <dt className="text-left text-sand-200/60">Verbindung</dt>
        <dd className="text-right">{online ? 'Online' : 'Offline'}</dd>
        <dt className="text-left text-sand-200/60">Modus</dt>
        <dd className="text-right">{standalone ? 'Installierte App' : 'Browser'}</dd>
        <dt className="text-left text-sand-200/60">Version</dt>
        <dd className="text-right">{__APP_VERSION__}</dd>
      </dl>
    </main>
  );
}
