import { useEffect, useState } from 'react';
import {
  applyUpdate,
  dismissNotice,
  initSession,
  select,
  sendCommands,
  setBuildOpen,
} from '../state/session.ts';
import { useGameStore } from '../state/store.ts';
import { Button } from './components/Button.tsx';
import { ContractsDialog } from './dialogs/ContractsDialog.tsx';
import { OfflineSummaryDialog } from './dialogs/OfflineSummaryDialog.tsx';
import { RoutesDialog } from './dialogs/RoutesDialog.tsx';
import { SettingsDialog } from './dialogs/SettingsDialog.tsx';
import { SavesDialog } from './dialogs/SavesDialog.tsx';
import { EventLog } from './EventLog.tsx';
import { Minimap } from './Minimap.tsx';
import { ActionDock } from './ActionDock.tsx';
import { BuildDialog } from './dialogs/BuildDialog.tsx';
import { FinanceDialog } from './dialogs/FinanceDialog.tsx';
import { FleetDialog } from './dialogs/FleetDialog.tsx';
import { ShipyardDialog } from './dialogs/ShipyardDialog.tsx';
import { GameOverDialog } from './dialogs/GameOverDialog.tsx';
import { WhatsNewDialog } from './dialogs/WhatsNewDialog.tsx';
import { GoalsDialog } from './dialogs/GoalsDialog.tsx';
import { NewGameDialog } from './dialogs/NewGameDialog.tsx';
import { MainMenu } from './MainMenu.tsx';
import { TutorialCard } from './TutorialCard.tsx';
import { Scene } from './Scene.tsx';
import { IslandPanel } from './panels/IslandPanel.tsx';
import { IslandSwitcher } from './panels/IslandSwitcher.tsx';
import { ShipPanel } from './panels/ShipPanel.tsx';
import { EditableTitle } from './EditableTitle.tsx';
import { TopBar } from './TopBar.tsx';

function DetailPanel() {
  const game = useGameStore((s) => s.game);
  const selection = useGameStore((s) => s.selection);
  if (!game || !selection) return null;

  const island = selection.kind === 'island' ? game.islands[selection.id] : undefined;
  const ship = selection.kind === 'ship' ? game.ships[selection.id] : undefined;
  if (!island && !ship) return null;

  return (
    <aside className="max-h-[55vh] shrink-0 overflow-y-auto border-t border-white/10 bg-sea-900 p-4 pb-screen-edge md:max-h-none md:w-[26rem] md:border-t-0 md:border-l">
      <div className="mb-3 flex items-center justify-between gap-2">
        {island ? (
          <EditableTitle
            key={island.id}
            name={island.name}
            inputLabel="Neuer Inselname"
            onRename={(name) => sendCommands([{ type: 'renameIsland', islandId: island.id, name }])}
          />
        ) : ship ? (
          <EditableTitle
            key={ship.id}
            name={ship.name}
            inputLabel="Neuer Schiffsname"
            onRename={(name) => sendCommands([{ type: 'renameShip', shipId: ship.id, name }])}
          />
        ) : null}
        <Button variant="ghost" onClick={() => select(null)} aria-label="Schließen">
          ×
        </Button>
      </div>
      {island ? <IslandSwitcher game={game} island={island} /> : null}
      {island ? <IslandPanel game={game} island={island} /> : null}
      {ship ? <ShipPanel game={game} ship={ship} /> : null}
    </aside>
  );
}

function Notice() {
  const notice = useGameStore((s) => s.notice);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismissNotice, 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  return (
    <div
      role="status"
      className="absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-lg bg-sea-700 px-3 py-2 text-sm shadow-lg"
    >
      {notice}
    </div>
  );
}

function UpdateBanner() {
  const available = useGameStore((s) => s.updateAvailable);
  if (!available) return null;
  return (
    <div className="flex items-center justify-center gap-3 bg-sun-400 px-3 py-1.5 text-sm text-sea-950">
      Neue Version verfügbar.
      <Button variant="secondary" className="min-h-7" onClick={() => void applyUpdate()}>
        Speichern und aktualisieren
      </Button>
    </div>
  );
}

export function App() {
  const phase = useGameStore((s) => s.phase);
  const screen = useGameStore((s) => s.screen);
  const hasSave = useGameStore((s) => s.hasSave);
  const inGame = screen === 'game';
  const error = useGameStore((s) => s.error);
  // The 2D map shows everything already; the minimap is for the 3D view.
  const show3d = useGameStore((s) => s.settings.graphics !== '2d');
  const [routesOpen, setRoutesOpen] = useState(false);
  const [fleetOpen, setFleetOpen] = useState(false);
  const buildOpen = useGameStore((s) => s.buildOpen);
  const [shipyardOpen, setShipyardOpen] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const [contractsOpen, setContractsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [financesOpen, setFinancesOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);

  useEffect(() => {
    void initSession();
  }, []);

  if (phase === 'loading') {
    return (
      <div className="flex h-full items-center justify-center text-sand-200/70">Lade Spiel …</div>
    );
  }
  if (phase === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <p className="font-semibold">Das Spiel konnte nicht gestartet werden.</p>
        <p className="text-sm text-sand-200/70">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <UpdateBanner />
      {inGame ? (
        <TopBar
          onOpenSaves={() => setSavesOpen(true)}
          onOpenContracts={() => setContractsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenGoals={() => setGoalsOpen(true)}
          onOpenFinances={() => setFinancesOpen(true)}
        />
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <Scene />
          {inGame ? (
            <>
              <TutorialCard />
              <div className="pointer-events-none absolute bottom-screen-edge left-[max(0.5rem,env(safe-area-inset-left))] flex max-w-[min(28rem,90%)] flex-col items-start gap-2">
                <EventLog />
                {show3d ? <Minimap /> : null}
              </div>
              <div className="pointer-events-none absolute right-[max(0.5rem,env(safe-area-inset-right))] bottom-screen-edge">
                <ActionDock
                  onOpenBuild={() => setBuildOpen(true)}
                  onOpenShipyard={() => setShipyardOpen(true)}
                  onOpenRoutes={() => setRoutesOpen(true)}
                  onOpenFleet={() => setFleetOpen(true)}
                />
              </div>
            </>
          ) : (
            <MainMenu
              onNewGame={() => setNewGameOpen(true)}
              onSaves={() => setSavesOpen(true)}
              onSettings={() => setSettingsOpen(true)}
              onWhatsNew={() => setWhatsNewOpen(true)}
            />
          )}
          <Notice />
        </main>
        {inGame ? <DetailPanel /> : null}
      </div>
      <RoutesDialog open={routesOpen} onOpenChange={setRoutesOpen} />
      <FleetDialog open={fleetOpen} onOpenChange={setFleetOpen} />
      <BuildDialog open={buildOpen} onOpenChange={setBuildOpen} />
      <ShipyardDialog open={shipyardOpen} onOpenChange={setShipyardOpen} />
      <SavesDialog
        open={savesOpen}
        onOpenChange={setSavesOpen}
        onNewGame={() => {
          setSavesOpen(false);
          setNewGameOpen(true);
        }}
      />
      <GoalsDialog open={goalsOpen} onOpenChange={setGoalsOpen} />
      <FinanceDialog open={financesOpen} onOpenChange={setFinancesOpen} />
      <WhatsNewDialog open={whatsNewOpen} onOpenChange={setWhatsNewOpen} />
      <NewGameDialog open={newGameOpen} onOpenChange={setNewGameOpen} confirmReplace={hasSave} />
      {inGame ? (
        <GameOverDialog onNewGame={() => setNewGameOpen(true)} onLoad={() => setSavesOpen(true)} />
      ) : null}
      <ContractsDialog open={contractsOpen} onOpenChange={setContractsOpen} />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      {inGame ? <OfflineSummaryDialog /> : null}
    </div>
  );
}
