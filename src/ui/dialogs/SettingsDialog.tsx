import { CONTRACT_DEADLINE_OPTIONS } from '../../core/index.ts';
import { sendCommands, updateSettings } from '../../state/session.ts';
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

const deadlineLabels: Record<string, { label: string; text: string }> = {
  '100': { label: 'Normal', text: 'Fristen wie vorgesehen.' },
  '150': { label: 'Länger (×1,5)', text: 'Anderthalbmal so viel Zeit zum Liefern.' },
  '200': { label: 'Doppelt (×2)', text: 'Doppelt so viel Zeit zum Liefern.' },
  off: { label: 'Keine Fristen', text: 'Verträge laufen, bis sie erfüllt sind. Keine Strafen.' },
};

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

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 rounded-lg bg-sea-950/60 p-3 text-sm">
      <span className="w-36 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-sun-400"
      />
      <span className="w-10 text-right tabular-nums">{value === 0 ? 'aus' : value}</span>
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
  const deadlinePercent = useGameStore((s) => s.game?.world.contractDeadlinePercent);
  const inGame = useGameStore((s) => s.screen === 'game' && s.game !== null);
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Einstellungen">
      <div className="space-y-5">
        <Section title="Ton">
          <Slider
            label="Musik"
            value={settings.musicVolume}
            onChange={(musicVolume) => void updateSettings({ ...settings, musicVolume })}
          />
          <Slider
            label="Meer und Geräusche"
            value={settings.effectsVolume}
            onChange={(effectsVolume) => void updateSettings({ ...settings, effectsVolume })}
          />
          <p className="text-xs text-sand-200/60">
            Alle Klänge werden live im Browser erzeugt. Im Hintergrund ist das Spiel stumm.
          </p>
        </Section>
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
        {inGame && deadlinePercent !== undefined ? (
          <Section title="Lieferverträge (dieses Spiel)">
            <div className="grid gap-2 sm:grid-cols-2">
              {CONTRACT_DEADLINE_OPTIONS.map((percent) => {
                const option = deadlineLabels[percent === null ? 'off' : String(percent)];
                if (!option) return null;
                return (
                  <Choice
                    key={String(percent)}
                    name="contract-deadlines"
                    checked={deadlinePercent === percent}
                    onChange={() => sendCommands([{ type: 'setContractDeadlines', percent }])}
                    label={option.label}
                    text={option.text}
                  />
                );
              })}
            </div>
            <p className="text-xs text-sand-200/60">
              Gilt sofort, auch für laufende Verträge, und wird mit dem Spielstand gespeichert.
            </p>
          </Section>
        ) : null}
        <Section title="Steuerung">
          <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-sea-950/60 p-3 text-sm">
            <input
              type="checkbox"
              checked={settings.touchRotate}
              onChange={(e) => void updateSettings({ ...settings, touchRotate: e.target.checked })}
              className="accent-sun-400"
            />
            <span>
              Karte mit zwei Fingern drehen
              <span className="block text-xs text-sand-200/60">
                Aus: Zwei Finger zoomen und verschieben nur. Mit der Maus dreht die rechte Taste.
              </span>
            </span>
          </label>
        </Section>
        <Section title="Einführung">
          <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-sea-950/60 p-3 text-sm">
            <input
              type="checkbox"
              checked={settings.showTutorial}
              onChange={(e) => void updateSettings({ ...settings, showTutorial: e.target.checked })}
              className="accent-sun-400"
            />
            „Erste Schritte“ im ersten Kapitel der Kampagne anzeigen
          </label>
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
