import { useSyncExternalStore } from 'react';

export type IslandTab = 'overview' | 'storage' | 'buildings' | 'market' | 'port';

/** The island panel's open tab, shared by all islands for the session. */
let current: IslandTab = 'overview';
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setIslandTab(tab: IslandTab): void {
  current = tab;
  for (const listener of listeners) listener();
}

export function useIslandTab(): IslandTab {
  return useSyncExternalStore(subscribe, () => current);
}
