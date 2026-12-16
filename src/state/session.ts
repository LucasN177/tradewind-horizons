import {
  createNewGame,
  type Command,
  type GameState,
  type ShipTarget,
  type WorldSettings,
} from '../core/index.ts';
import { definitions, scenarios, starterScenario } from '../data/index.ts';
import { exportSaveFile, readSaveFile } from '../persistence/files.ts';
import { SaveFormatError } from '../persistence/saveFormat.ts';
import type { Settings } from '../persistence/settings.ts';
import {
  AUTOSAVE_SLOT,
  DexieStorage,
  requestPersistentStorage,
  type StorageAdapter,
} from '../persistence/storage.ts';
import { sound } from '../audio/engine.ts';
import { soundsForEvents } from '../audio/sounds.ts';
import { createSimulationClient, type SimulationClient } from '../worker/client.ts';
import type { Snapshot, Speed } from '../worker/runner.ts';
import { LOG_LIMIT, useGameStore, type Selection } from './store.ts';

/**
 * Connects UI, simulation worker and storage. The UI only calls these functions
 * and reads the store; it never talks to the worker or the database directly.
 */

const AUTOSAVE_INTERVAL_MS = 15_000;

let client: SimulationClient | null = null;
let storage: StorageAdapter | null = null;
let started = false;
let logCounter = 0;
let applyUpdateFn: ((reload?: boolean) => Promise<void>) | null = null;
let hiddenAt: number | null = null;
/** Speed to restore when leaving the main menu. */
let menuResumeSpeed: Speed = 1;

const set = useGameStore.setState;
const get = useGameStore.getState;

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
}

function message(error: unknown): string {
  if (error instanceof SaveFormatError) return error.message;
  return error instanceof Error ? error.message : String(error);
}

function onSnapshot(snapshot: Snapshot): void {
  if (get().screen === 'game')
    for (const name of soundsForEvents(snapshot.events)) sound.play(name);
  const at = Date.now();
  const entries = snapshot.events.map((event) => ({ id: ++logCounter, event, at }));
  set((s) => ({
    game: snapshot.state,
    speed: snapshot.speed,
    log: entries.length > 0 ? [...s.log, ...entries].slice(-LOG_LIMIT) : s.log,
  }));
}

async function refreshSaves(): Promise<void> {
  if (!storage) return;
  set({ saves: await storage.list() });
}

async function writeSave(slot: string, name: string, state: GameState): Promise<void> {
  if (!storage) return;
  await storage.save(slot, name, state);
  set({ lastSavedAt: Date.now() });
  await refreshSaves();
}

/** Saves from the latest snapshot without a worker round trip (for page hide). */
function autosaveFromSnapshot(): void {
  const game = get().game;
  if (game && get().hasSave) void writeSave(AUTOSAVE_SLOT, 'Autosave', game).catch(() => undefined);
}

async function autosave(): Promise<void> {
  // No game to keep (first start, or the current game was deleted).
  if (!client || !get().hasSave) return;
  await writeSave(AUTOSAVE_SLOT, 'Autosave', await client.getState());
}

async function switchTo(state: GameState, notice: string): Promise<void> {
  if (!client) return;
  await client.load(state);
  set({ log: [], selection: null, focusIslandId: null, notice, hasSave: true });
  await autosave();
  enterGame(1);
}

function enterGame(speed: Speed): void {
  set({ screen: 'game' });
  void client?.setSpeed(speed);
}

/** Shows the main menu; the game is saved and paused behind it. */
export function openMenu(): void {
  const speed = get().speed;
  menuResumeSpeed = speed === 0 ? 1 : speed;
  void client?.setSpeed(0);
  set({ screen: 'menu', selection: null, focusIslandId: null });
  void autosave().catch(() => undefined);
}

/** Leaves the main menu and lets the current game run again. */
export function continueGame(): void {
  enterGame(menuResumeSpeed);
}

export async function initSession(): Promise<void> {
  if (started) return;
  started = true;
  try {
    storage = new DexieStorage();
    client = createSimulationClient();

    const settings = await storage.loadSettings().catch(() => get().settings);
    set({ settings });
    sound.setVolumes(settings.musicVolume, settings.effectsVolume);
    // Browsers only allow audio after a user gesture.
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    // A soft click for every button press.
    document.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button')) sound.play('click');
    });

    let state: GameState | null = null;
    let savedAt: number | null = null;
    let notice: string | null = null;
    try {
      const loaded = await storage.loadWithTime(AUTOSAVE_SLOT);
      if (loaded) {
        state = loaded.state;
        savedAt = loaded.savedAt;
        notice = null;
      }
    } catch (error) {
      notice = `Autosave konnte nicht geladen werden (${message(error)}). Neues Spiel gestartet.`;
    }
    const hasSave = state !== null;
    if (settings.lastSeenVersion === null) {
      // New players start on the current version. Players from before 0.6.0 (which did not
      // record a version yet) have a save and get to see what is new.
      await updateSettings({ ...settings, lastSeenVersion: hasSave ? '0.5.0' : __APP_VERSION__ });
    }
    await client.start(
      state ?? createNewGame(definitions, starterScenario, randomSeed()),
      onSnapshot,
    );
    if (savedAt) {
      await client.suspend();
      const summary = await client.resume(Date.now() - savedAt, settings);
      if (summary) set({ offlineSummary: summary });
    }
    // The app opens on the main menu; the game waits paused behind it.
    await client.setSpeed(0);
    set({ phase: 'ready', notice, hasSave });
    await refreshSaves();
    set({ persistentStorage: await requestPersistentStorage().catch(() => false) });

    setInterval(() => void autosave().catch(() => undefined), AUTOSAVE_INTERVAL_MS);
    document.addEventListener('visibilitychange', () => void onVisibilityChange());
    window.addEventListener('pagehide', autosaveFromSnapshot);
  } catch (error) {
    set({ phase: 'error', error: message(error) });
  }
}

async function onVisibilityChange(): Promise<void> {
  if (!client) return;
  sound.setVisible(document.visibilityState === 'visible');
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
    autosaveFromSnapshot();
    await client.suspend();
    return;
  }
  const elapsed = hiddenAt === null ? 0 : Date.now() - hiddenAt;
  hiddenAt = null;
  const summary = await client.resume(elapsed, get().settings);
  if (summary) set({ offlineSummary: summary });
  await autosave().catch(() => undefined);
}

export async function updateSettings(settings: Settings): Promise<void> {
  set({ settings });
  sound.setVolumes(settings.musicVolume, settings.effectsVolume);
  await storage?.saveSettings(settings);
}

/** Port view: flies the 3D camera to an island's harbour (null = back to the world view). */
export function focusIsland(islandId: string | null): void {
  set({ focusIslandId: islandId });
  sound.setPortView(islandId !== null);
  if (islandId) set({ selection: { kind: 'island', id: islandId } });
}

export function dismissOfflineSummary(): void {
  set({ offlineSummary: null });
}

export function sendCommands(commands: Command[]): void {
  void client?.send(commands);
}

export function setSpeed(speed: Speed): void {
  void client?.setSpeed(speed);
}

export function select(selection: Selection): void {
  set({ selection, plottingCourse: false });
}

export function setBuildOpen(open: boolean): void {
  set({ buildOpen: open });
}

/** Arms or cancels course plotting: the next tap on the map sends the selected ship there. */
export function setPlottingCourse(on: boolean): void {
  set({ plottingCourse: on });
}

/** Sends the selected ship on a manual course; it leaves its route. */
export function setCourse(target: ShipTarget): boolean {
  const selection = useGameStore.getState().selection;
  if (selection?.kind !== 'ship') return false;
  sendCommands([{ type: 'moveShip', shipId: selection.id, target }]);
  set({ plottingCourse: false });
  return true;
}

export function dismissNotice(): void {
  set({ notice: null });
}

export async function saveAs(name: string): Promise<void> {
  if (!client) return;
  const trimmed = name.trim() || 'Spielstand';
  await writeSave(`save-${Date.now()}`, trimmed, await client.getState());
  set({ notice: `„${trimmed}" gespeichert.` });
}

export async function overwriteSave(slot: string, name: string): Promise<void> {
  if (!client) return;
  await writeSave(slot, name, await client.getState());
  set({ notice: `„${name}" überschrieben.` });
}

export async function saveNow(): Promise<void> {
  await autosave();
  set({ notice: 'Gespeichert.' });
}

export async function loadSave(slot: string): Promise<void> {
  if (!storage) return;
  try {
    const state = await storage.load(slot);
    if (!state) throw new Error('Spielstand nicht gefunden.');
    await switchTo(state, 'Spielstand geladen.');
  } catch (error) {
    set({ notice: `Laden fehlgeschlagen: ${message(error)}` });
  }
}

export async function deleteSave(slot: string): Promise<void> {
  await storage?.remove(slot);
  await refreshSaves();
}

/**
 * Deletes the current game (the autosave behind "Weiterspielen"). Named saves stay. The menu
 * then offers only a new game; a fresh, unsaved world waits behind it.
 */
export async function deleteCurrentGame(): Promise<void> {
  if (!client || !storage) return;
  set({ hasSave: false }); // stops autosaving before anything else
  await client.load(createNewGame(definitions, starterScenario, randomSeed()));
  await client.setSpeed(0);
  await storage.remove(AUTOSAVE_SLOT);
  set({
    screen: 'menu',
    log: [],
    selection: null,
    focusIslandId: null,
    offlineSummary: null,
    notice: 'Aktuelles Spiel gelöscht.',
  });
  await refreshSaves();
}

/** A random world seed for the new-game dialog. */
export function randomWorldSeed(): number {
  return randomSeed() % 1_000_000;
}

export async function startNewGame(
  scenarioId: string = starterScenario.id,
  worldSettings?: WorldSettings,
): Promise<void> {
  const scenario = scenarios[scenarioId] ?? starterScenario;
  await switchTo(
    createNewGame(definitions, scenario, worldSettings?.seed ?? randomSeed(), worldSettings),
    `Neues Spiel: ${scenario.name}`,
  );
}

export async function exportGame(): Promise<void> {
  if (!client) return;
  exportSaveFile(await client.getState());
}

export async function importGame(file: File): Promise<void> {
  try {
    await switchTo(await readSaveFile(file), `„${file.name}" importiert.`);
  } catch (error) {
    set({ notice: `Import fehlgeschlagen: ${message(error)}` });
  }
}

export function setUpdateHandler(apply: (reload?: boolean) => Promise<void>): void {
  applyUpdateFn = apply;
}

/** Saves first, then activates the new service worker and reloads. */
export async function applyUpdate(): Promise<void> {
  await autosave().catch(() => undefined);
  await applyUpdateFn?.(true);
}
