import { useSyncExternalStore } from 'react';

/**
 * Which collapsible sections are open, by id ("island.market"). Shared by all islands, so a
 * section opened once stays open when another island is selected. Lives for the session only.
 */
const open = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isSectionOpen(id: string): boolean {
  return open.has(id);
}

export function toggleSection(id: string): void {
  if (open.has(id)) open.delete(id);
  else open.add(id);
  for (const listener of listeners) listener();
}

export function useSectionOpen(id: string): boolean {
  return useSyncExternalStore(subscribe, () => open.has(id));
}
