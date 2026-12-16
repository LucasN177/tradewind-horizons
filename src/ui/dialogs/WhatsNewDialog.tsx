import { updateSettings } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { releases, releasesSince, type Release } from '../changelog.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';

function ReleaseNotes({ release }: { release: Release }) {
  return (
    <section className="space-y-2 rounded-xl border border-white/5 bg-sea-950/60 p-3">
      <h3 className="text-sm font-semibold">
        🏷️ Version {release.version}{' '}
        <span className="font-normal text-sand-200/50">· {release.date}</span>
      </h3>
      <ul className="list-disc space-y-1 pl-5 text-sm text-sand-200/85">
        {release.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Opens by itself once after an update (newer version than last seen), or on request from
 * the main menu with the full list.
 */
export function WhatsNewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const settings = useGameStore((s) => s.settings);
  const unseen = settings.lastSeenVersion !== __APP_VERSION__;
  const list = unseen ? releasesSince(settings.lastSeenVersion ?? '') : releases;
  const close = () => {
    if (unseen) void updateSettings({ ...settings, lastSeenVersion: __APP_VERSION__ });
    onOpenChange(false);
  };
  return (
    <Modal
      open={open || unseen}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={unseen ? `✨ Neu in Version ${__APP_VERSION__}` : '✨ Was ist neu'}
      description={unseen ? 'Das Spiel wurde aktualisiert.' : 'Alle Versionen'}
    >
      <div className="space-y-3">
        {list.map((release) => (
          <ReleaseNotes key={release.version} release={release} />
        ))}
        {unseen ? (
          <Button variant="primary" onClick={close}>
            ▶️ Weiter
          </Button>
        ) : null}
      </div>
    </Modal>
  );
}
