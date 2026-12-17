import {
  CONTRACT_DEADLINE_OPTIONS,
  SHIP_SPEED_PERCENT,
  type GameFeature,
} from '../../core/index.ts';

const SHIP_SPEED_TEXT: Record<number, { label: string; text: string }> = {
  100: { label: 'Normal', text: 'Die Tempowerte der Schiffsklassen' },
  150: { label: 'Schnell', text: 'Anderthalbfaches Tempo' },
  200: { label: 'Sehr schnell', text: 'Doppeltes Tempo (Standard für neue Spiele)' },
  300: { label: 'Rasant', text: 'Dreifaches Tempo' },
};
import { sendCommands, updateSettings } from '../../state/session.ts';
import { useGameStore } from '../../state/store.ts';
import { Modal } from '../components/Modal.tsx';
import { muted } from '../components/cardStyles.ts';
import { Card, CardTitle } from '../components/Cards.tsx';
import {
  OFFLINE_CAPS,
  type GraphicsSetting,
  type OfflineMode,
} from '../../persistence/settings.ts';

const graphicsOptions: { value: GraphicsSetting; label: string; text: string }[] = [
  {
    value: 'auto',
    label: '✨ Automatisch',
    text: 'Passt sich dem Gerät an und senkt die Qualität, wenn es ruckelt.',
  },
  { value: 'high', label: '🌟 Hoch', text: 'Schatten, feine Wellen, dichter Regen.' },
  { value: 'medium', label: '⭐ Mittel', text: 'Ohne Schatten, weniger Details.' },
  { value: 'low', label: '🔋 Niedrig', text: 'Für ältere Geräte; schont den Akku.' },
  { value: '2d', label: '🗺️ 2D-Karte', text: 'Einfache Karte ohne 3D.' },
];

const modes: { value: OfflineMode; label: string; text: string }[] = [
  {
    value: 'full',
    label: '🌍 Welt läuft weiter',
    text: 'Schiffe fahren, Märkte und Verträge laufen. Streiks und Pannen bleiben aus, solange du weg bist.',
  },
  {
    value: 'production',
    label: '🏭 Nur Produktion',
    text: 'Gebäude produzieren ins Lager, alles andere ruht.',
  },
  {
    value: 'off',
    label: '⏸️ Pausiert',
    text: 'Die Zeit steht still, solange das Spiel geschlossen ist.',
  },
];

const deadlineLabels: Record<string, { label: string; text: string }> = {
  '100': { label: '⏱ Normal', text: 'Fristen wie vorgesehen.' },
  '150': { label: '⏳ Länger (×1,5)', text: 'Anderthalbmal so viel Zeit zum Liefern.' },
  '200': { label: '⌛ Doppelt (×2)', text: 'Doppelt so viel Zeit zum Liefern.' },
  off: { label: '♾️ Keine Fristen', text: 'Verträge laufen, bis sie erfüllt sind. Keine Strafen.' },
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
      className={`flex cursor-pointer gap-3 rounded-lg p-3 text-sm ${checked ? 'bg-sea-700 ring-1 ring-sun-400/60' : 'bg-sea-900/60 hover:bg-white/5'}`}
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
    <label className="flex items-center gap-3 rounded-lg bg-sea-900/60 p-3 text-sm">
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

/** Content that can be switched on and off per game. */
const FEATURES: readonly {
  feature: GameFeature;
  icon: string;
  label: string;
  text: string;
  /** Only has an effect while this feature is on. */
  requires?: GameFeature;
}[] = [
  {
    feature: 'pirates',
    icon: '☠️',
    label: 'Piraten auf See',
    text: 'Aus: keine Piratennester, keine Überfälle. Bestehende Nester verschwinden von der Karte, solange der Schalter aus ist.',
  },
  {
    feature: 'seasons',
    icon: '🍂',
    label: 'Jahreszeiten',
    text: 'Ein Jahr hat vier Jahreszeiten zu je 10 Tagen. Felder und Obstplantagen ernten je nach Jahreszeit, die Nachfrage nach Saft, Kohle oder Kleidung schwankt, im Herbst und Winter stürmt es öfter. Aus: jeder Tag ist gleich.',
  },
  {
    feature: 'spoilage',
    icon: '🧊',
    label: 'Verderb und Kühlkette',
    text: 'Frischfisch, Krabben und Früchte verderben im Insellager jeden Tag ein Stück, außer die Insel hat ein Kühlhaus. Auf dem Kühlschiff bleibt alles frisch, und nur Kühlschiffe dürfen Kühlware laden. Aus: nichts verdirbt, und jedes Schiff darf Kühlware laden.',
  },
  {
    feature: 'ice',
    icon: '❄️',
    label: 'Eis im Winter',
    text: 'Im Winter frieren die Häfen der Inseln im Norden zu: Kein Schiff kommt hinein oder hinaus, außer ein Eisbrecher liegt dort. Die Hauptinsel bleibt offen. Braucht die Jahreszeiten.',
    requires: 'seasons',
  },
  {
    feature: 'fog',
    icon: '🌫️',
    label: 'Kartennebel',
    text: 'Neue Endlosspiele kennen nur die Inseln nahe der Hauptinsel. Schiffe entdecken, was in ihrer Sichtweite liegt, ein Forschungsschiff sieht besonders weit. Inseln im Nebel lassen sich nicht erschließen. Aus: alle Inseln sind bekannt.',
  },
  {
    feature: 'wrecks',
    icon: '🛳️',
    label: 'Wracks und Treibgut',
    text: 'Auf See tauchen für ein paar Tage Funde auf. Treibgut fischt jedes Schiff auf, das vorbeifährt; ein Wrack hebt ein Bergungsschiff, das daneben ankert. Aus: keine Funde.',
  },
  {
    feature: 'blueprints',
    icon: '📐',
    label: 'Baupläne',
    text: 'Schlepper, Leuchtturm und Schwerlastkran „Riese“ brauchen einen Bauplan. Den gibt es in gehobenen Wracks, in seltenen Bauplan-Verträgen und für einige Etappenziele. Was du schon besitzt, darfst du weiter bauen. Aus: alles ist ohne Bauplan zu haben.',
  },
  {
    feature: 'seaFog',
    icon: '🌁',
    label: 'Nebelbänke auf See',
    text: 'Ab und zu liegt eine Nebelbank auf dem Meer. Schiffe darin fahren mit halber Kraft, außer sie haben Radar (Nachrüstung) oder sind ein Forschungsschiff. Aus: kein Nebel auf See.',
  },
  {
    feature: 'hurricanes',
    icon: '🌀',
    label: 'Hurrikane',
    text: 'Im Herbst zieht manchmal ein Hurrikan übers Meer, mit einem halben Tag Vorwarnung. Inseln darunter haben Sturm, Schiffe darin fahren mit halber Kraft. Ohne Jahreszeiten selten das ganze Jahr. Aus: keine Hurrikane.',
  },
  {
    feature: 'havaries',
    icon: '🆘',
    label: 'Havarien',
    text: 'Ein Schiff unter 40 % Zustand kann im Sturm auf See havarieren. Ein Schlepper, der daneben ankert, macht es wieder flott; sonst schleppt es die Seenotrettung nach anderthalb Tagen für 3.000 € zur nächsten Insel. Aus: keine Havarien.',
  },
  {
    feature: 'tradeWinds',
    icon: '🌬️',
    label: 'Passatwinde und Meeresströmungen',
    text: 'Ein beständiger Passat weht übers Meer (die Richtung steht oben in der Leiste und am Kompass der Seekarte), dazu fließen drei Strömungen durchs offene Wasser. Mit dem Wind und in einer Strömung fahren Schiffe schneller, dagegen etwas langsamer; Kurse nehmen den schnellsten Weg. Der Holzkutter mit Segel spürt den Wind am stärksten. Aus: ruhige See, Kurse nehmen den kürzesten Weg.',
  },
  {
    feature: 'canals',
    icon: '🚧',
    label: 'Kanäle und Lotsen',
    text: 'Ab dem Rang Handelshaus lässt sich ein Kanal durch eine Insel bauen: vom Hafen an der Stadt vorbei zur Rückseite. Kurse zu Inseln dahinter sparen die Fahrt um die ganze Insel, und fremde Schiffe zahlen jeden Tag Maut. Die Lotsenstation lässt Schiffe doppelt so schnell anlegen, halbiert das Liegegeld in der Warteschlange und bringt Schiffe zügig durch den Kanal. Aus: Kanäle sind gesperrt, Lotsen und Maut ruhen; die Gebäude bleiben stehen.',
  },
  {
    feature: 'landPurchase',
    icon: '🏗️',
    label: 'Bauplätze kaufen',
    text: 'Auf jeder Insel lassen sich bis zu zwei Bauplätze dazukaufen (8.000 € und 20.000 €), zusätzlich zu denen aus dem Wohlstand. Aus: Bauplätze gibt es nur durch Wohlstand; schon gekaufte bleiben.',
  },
  {
    feature: 'captains',
    icon: '🧑‍✈️',
    label: 'Kapitäne',
    text: 'Jedes Schiff kann einen Kapitän bekommen (Einstellung und Tageslohn). Er sammelt mit jeder Seemeile Erfahrung, wird mit jeder Stufe schneller und sparsamer und bringt Eigenschaften wie „Sturmerprobt“ mit. Aus: Kapitäne bleiben an Land, kosten nichts und wirken nicht.',
  },
  {
    feature: 'refits',
    icon: '🛠️',
    label: 'Nachrüstungen',
    text: 'In der Werft lassen sich Schiffe nachrüsten: Kupferbeschlag, Sparmotor, Bordkran, Radar und mehr. Je nach Schiffsklasse 1–3 Plätze. Aus: Nachrüstungen wirken nicht.',
  },
];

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
  const world = useGameStore((s) => s.game?.world);
  const endless = useGameStore((s) => s.game?.progress.mode === 'endless');
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="⚙️ Einstellungen">
      <div className="space-y-3">
        <Card>
          <CardTitle icon="🔊">Ton</CardTitle>
          <div className="space-y-2">
            <Slider
              label="🎵 Musik"
              value={settings.musicVolume}
              onChange={(musicVolume) => void updateSettings({ ...settings, musicVolume })}
            />
            <Slider
              label="🌊 Meer und Geräusche"
              value={settings.effectsVolume}
              onChange={(effectsVolume) => void updateSettings({ ...settings, effectsVolume })}
            />
            <p className={muted}>
              Alle Klänge werden live im Browser erzeugt. Im Hintergrund ist das Spiel stumm.
            </p>
          </div>
        </Card>
        <Card>
          <CardTitle icon="🌙">Während du weg bist</CardTitle>
          <div className="space-y-2">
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
            <p className={muted}>Eine Stunde Abwesenheit entspricht einem Spieltag.</p>
          </div>
        </Card>
        <Card>
          <CardTitle icon="🎨">Grafik</CardTitle>
          <div className="space-y-2">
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
          </div>
        </Card>
        {inGame && deadlinePercent !== undefined ? (
          <Card>
            <CardTitle icon="📜">Lieferverträge (dieses Spiel)</CardTitle>
            <div className="space-y-2">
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
              <p className={muted}>
                Gilt sofort, auch für laufende Verträge, und wird mit dem Spielstand gespeichert.
              </p>
            </div>
          </Card>
        ) : null}
        {inGame ? (
          <Card>
            <CardTitle icon="💨">Schiffstempo (dieses Spiel)</CardTitle>
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.values(SHIP_SPEED_PERCENT).map((percent) => (
                  <Choice
                    key={percent}
                    name="ship-speed"
                    checked={(world?.shipSpeed ?? 100) === percent}
                    onChange={() => sendCommands([{ type: 'setShipSpeed', percent }])}
                    label={SHIP_SPEED_TEXT[percent]?.label ?? `${percent} %`}
                    text={SHIP_SPEED_TEXT[percent]?.text ?? ''}
                  />
                ))}
              </div>
              <p className={muted}>
                Gilt für alle Schiffe, auch auf laufender Fahrt ab dem nächsten Ablegen. Schneller
                heißt mehr Fahrten pro Tag; Treibstoff und Verschleiß zählen pro Seetag, eine Fahrt
                wird also auch billiger.
              </p>
            </div>
          </Card>
        ) : null}
        {inGame ? (
          <Card>
            <CardTitle icon="🧩">Inhalte (dieses Spiel)</CardTitle>
            <div className="space-y-2">
              {FEATURES.map((f) => (
                <label
                  key={f.feature}
                  className={`flex items-center gap-3 rounded-lg bg-sea-900/60 p-3 text-sm ${f.requires !== undefined && world?.[f.requires] === false ? 'opacity-50' : 'cursor-pointer'}`}
                >
                  <input
                    type="checkbox"
                    checked={world?.[f.feature] !== false}
                    disabled={f.requires !== undefined && world?.[f.requires] === false}
                    onChange={(e) =>
                      sendCommands([
                        { type: 'setFeature', feature: f.feature, enabled: e.target.checked },
                      ])
                    }
                    className="accent-sun-400"
                  />
                  <span>
                    {f.icon} {f.label}
                    <span className="block text-xs text-sand-200/60">{f.text}</span>
                  </span>
                </label>
              ))}
              <p className={muted}>
                {endless
                  ? 'Gilt sofort und wird mit dem Spielstand gespeichert.'
                  : 'Die Kampagnenkapitel spielen ohne diese Inhalte; die Schalter gelten, sobald du endlos weiterspielst.'}
              </p>
            </div>
          </Card>
        ) : null}
        <Card>
          <CardTitle icon="🎮">Steuerung</CardTitle>
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-sea-900/60 p-3 text-sm">
              <input
                type="checkbox"
                checked={settings.touchRotate}
                onChange={(e) =>
                  void updateSettings({ ...settings, touchRotate: e.target.checked })
                }
                className="accent-sun-400"
              />
              <span>
                Karte mit zwei Fingern drehen
                <span className="block text-xs text-sand-200/60">
                  Aus: Zwei Finger zoomen und verschieben nur. Mit der Maus dreht die rechte Taste.
                </span>
              </span>
            </label>
          </div>
        </Card>
        <Card>
          <CardTitle icon="🎓">Einführung</CardTitle>
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-sea-900/60 p-3 text-sm">
              <input
                type="checkbox"
                checked={settings.showTutorial}
                onChange={(e) =>
                  void updateSettings({ ...settings, showTutorial: e.target.checked })
                }
                className="accent-sun-400"
              />
              „Erste Schritte“ im ersten Kapitel der Kampagne anzeigen
            </label>
          </div>
        </Card>
        {settings.offlineMode !== 'off' ? (
          <Card>
            <CardTitle icon="⏱️">Höchstens nachrechnen</CardTitle>
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {OFFLINE_CAPS.map((hours) => (
                  <Choice
                    key={hours}
                    name="offline-cap"
                    checked={settings.offlineCapHours === hours}
                    onChange={() => void updateSettings({ ...settings, offlineCapHours: hours })}
                    label={`⏱️ ${hours} Stunden`}
                  />
                ))}
              </div>
            </div>
          </Card>
        ) : null}
      </div>
    </Modal>
  );
}
