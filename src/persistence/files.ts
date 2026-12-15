import { dayOf, type GameState } from '../core/index.ts';
import { decodeSave, encodeSave } from './saveFormat.ts';

export const SAVE_FILE_EXTENSION = '.twh';

/** Offers the current game as a file download (backup against storage eviction). */
export function exportSaveFile(state: GameState): void {
  const bytes = encodeSave(state, Date.now());
  const blob = new Blob([bytes as BlobPart], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tradewind-tag-${dayOf(state.tick) + 1}${SAVE_FILE_EXTENSION}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readSaveFile(file: File): Promise<GameState> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return decodeSave(bytes).state;
}
