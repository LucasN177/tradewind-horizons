import { registerSW } from 'virtual:pwa-register';

/**
 * Registers the service worker. With registerType 'prompt' a new version is only
 * activated when the player confirms, so a running game is never reloaded unexpectedly.
 */
export function registerServiceWorker(
  onNeedRefresh: () => void,
): ((reload?: boolean) => Promise<void>) | null {
  if (!('serviceWorker' in navigator)) return null;
  return registerSW({ immediate: true, onNeedRefresh });
}
