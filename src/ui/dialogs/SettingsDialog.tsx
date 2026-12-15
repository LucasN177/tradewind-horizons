import { updateSettings } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Modal } from '../components/Modal.tsx';
import { Section } from '../components/Section.tsx';
import {
  OFFLINE_CAPS,
  type GraphicsSetting,
  type OfflineMode,
} from '../../persistence/settings.ts';

const graphicsOptions: { value: GraphicsSetting; label: string; text: string }[] = [
  {
    value: 'auto',
    label: 'Automatisch',
    text: 'Passt sich dem Gerät an und senkt die Qualität, wenn es ruckelt.',
  },
  { value: 'high', label: 'Hoch', text: 'Schatten, feine Wellen, dichter Regen.' },
  { value: 'medium', label: 'Mittel', text: 'Ohne Schatten, weniger Details.' },
  { value: 'low', label: 'Niedrig', text: 'Für ältere Geräte; schont den Akku.' },
  { value: '2d', label: '2D-Karte', text: 'Einfache Karte ohne 3D.' },
];

const modes: { value: OfflineMode; label: string; text: string }[] = [
  {
    value: 'full',
    label: 'Welt läuft weiter',
    text: 'Schiffe fahren, Märkte und Verträge laufen. Streiks und Pannen bleiben aus, solange du weg bist.',
  },
  {
    value: 'production',
    label: 'Nur Produktion',
    text: 'Gebäude produzieren ins Lager, alles andere ruht.',
  },
  {
    value: 'off',
    label: 'Pausiert',
    text: 'Die Zeit steht still, solange das Spiel geschlossen ist.',
  },
];

function Choice({
  name,
  checked,
  onChange,
  label,
  text,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  text?: string;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg p-3 text-sm ${checked ? 'bg-sea-700' : 'bg-sea-950/60 hover:bg-white/5'}`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-0.5 accent-sun-400"
      />
      <span>
        <span className="font-medium">{label}</span>
        {text ? <span className="block text-xs text-sand-200/60">{text}</span> : null}
      </span>
    </label>
  );
}

export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const settings = useGameStore((s) => s.settings);
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Einstellungen">
      <div className="space-y-5">
        <Section title="Während du weg bist">
          <div className="space-y-2">
            {modes.map((m) => (
              <Choice
                key={m.value}
                name="offline-mode"
                checked={settings.offlineMode === m.value}
                onChange={() => void updateSettings({ ...settings, offlineMode: m.value })}
                label={m.label}
                text={m.text}
              />
            ))}
          </div>
          <p className="text-xs text-sand-200/60">
            Eine Stunde Abwesenheit entspricht einem Spieltag.
          </p>
        </Section>
        <Section title="Grafik">
          <div className="grid gap-2 sm:grid-cols-2">
            {graphicsOptions.map((g) => (
              <Choice
                key={g.value}
                name="graphics"
                checked={settings.graphics === g.value}
                onChange={() => void updateSettings({ ...settings, graphics: g.value })}
                label={g.label}
                text={g.text}
              />
            ))}
          </div>
        </Section>
        {settings.offlineMode !== 'off' ? (
          <Section title="Höchstens nachrechnen">
            <div className="grid grid-cols-2 gap-2">
              {OFFLINE_CAPS.map((hours) => (
                <Choice
                  key={hours}
                  name="offline-cap"
                  checked={settings.offlineCapHours === hours}
                  onChange={() => void updateSettings({ ...settings, offlineCapHours: hours })}
                  label={`${hours} Stunden`}
                />
              ))}
            </div>
          </Section>
        ) : null}
      </div>
    </Modal>
  );
}
