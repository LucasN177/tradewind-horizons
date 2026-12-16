import { useRef, useState } from 'react';
import { dayOf } from '../../core/index.ts';
import { AUTOSAVE_SLOT } from '../../persistence/storage.ts';
import { SAVE_FILE_EXTENSION } from '../../persistence/files.ts';
import {
  deleteCurrentGame,
  deleteSave,
  exportGame,
  importGame,
  loadSave,
  overwriteSave,
  saveAs,
  saveNow,
} from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Button } from '../components/Button.tsx';
import { Modal } from '../components/Modal.tsx';
import { muted } from '../components/cardStyles.ts';
import { Card, CardTitle } from '../components/Cards.tsx';
import { formatDate, formatMoney } from '../format.ts';

export function SavesDialog({
  open,
  onOpenChange,
  onNewGame,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNewGame: () => void;
}) {
  const saves = useGameStore((s) => s.saves);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const persistent = useGameStore((s) => s.persistentStorage);
  const [name, setName] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const close = () => onOpenChange(false);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="💾 Spielstände"
      description="Automatisch alle 15 Sekunden und beim Wechsel in den Hintergrund gespeichert."
    >
      <div className="space-y-3">
        <Card>
          <CardTitle icon="💾">Speichern</CardTitle>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void saveNow()}>
                💾 Jetzt speichern
              </Button>
              <input
                className="min-w-0 flex-1 rounded-lg bg-sea-900 px-2 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-sun-400"
                placeholder="Name für neuen Spielstand"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button
                onClick={() => {
                  void saveAs(name);
                  setName('');
                }}
              >
                📝 Speichern als …
              </Button>
            </div>
            <p className={muted}>
              {lastSavedAt
                ? `Zuletzt gespeichert: ${formatDate(lastSavedAt)}`
                : 'In dieser Sitzung noch nicht gespeichert.'}
              {persistent === false
                ? ' · Hinweis: Der Browser kann gespeicherte Daten löschen. Exportiere wichtige Spielstände als Datei.'
                : ''}
            </p>
          </div>
        </Card>

        <Card>
          <CardTitle icon="🗂️">Gespeicherte Spielstände</CardTitle>
          <div className="space-y-2">
            <ul className="space-y-2">
              {saves.map((save) => (
                <li
                  key={save.slot}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-sea-900/60 p-2.5 text-sm"
                >
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sea-700/50 text-xl"
                  >
                    {save.slot === AUTOSAVE_SLOT ? '🔄' : '💾'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {save.slot === AUTOSAVE_SLOT ? 'Aktuelles Spiel (Autosave)' : save.name}
                    </div>
                    <div className={muted}>
                      🕒 {formatDate(save.updatedAt)} · 📅 Tag {dayOf(save.tick) + 1} · 💰{' '}
                      {formatMoney(save.money)} · {(save.bytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <Button
                    onClick={() => {
                      if (
                        confirm(
                          `„${save.name}" laden? Ungespeicherter Fortschritt seit dem letzten Autosave geht verloren.`,
                        )
                      ) {
                        void loadSave(save.slot);
                        close();
                      }
                    }}
                  >
                    📂 Laden
                  </Button>
                  {save.slot !== AUTOSAVE_SLOT ? (
                    <>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          if (confirm(`„${save.name}" mit dem aktuellen Spiel überschreiben?`))
                            void overwriteSave(save.slot, save.name);
                        }}
                      >
                        ✏️ Überschreiben
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          if (confirm(`„${save.name}" endgültig löschen?`))
                            void deleteSave(save.slot);
                        }}
                      >
                        🗑️ Löschen
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (
                          confirm(
                            'Das aktuelle Spiel endgültig löschen? Benannte Spielstände bleiben erhalten. Danach geht es zurück ins Hauptmenü.',
                          )
                        ) {
                          void deleteCurrentGame();
                          close();
                        }
                      }}
                    >
                      🗑️ Löschen
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card>
          <CardTitle icon="📁">Datei</CardTitle>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void exportGame()}>📤 Als Datei exportieren</Button>
              <Button onClick={() => fileInput.current?.click()}>📥 Datei importieren</Button>
              <input
                ref={fileInput}
                type="file"
                accept={SAVE_FILE_EXTENSION}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    void importGame(file);
                    close();
                  }
                }}
              />
            </div>
            <p className={muted}>
              Sicherung außerhalb des Browsers, auch zum Übertragen auf ein anderes Gerät.
            </p>
          </div>
        </Card>

        <Card>
          <CardTitle icon="🆕">Neues Spiel</CardTitle>
          <div className="space-y-2">
            <Button variant="danger" onClick={onNewGame}>
              🗺️ Szenario wählen …
            </Button>
          </div>
        </Card>
      </div>
    </Modal>
  );
}
