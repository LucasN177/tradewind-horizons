import {
  CAPTAIN_HIRE_COST,
  CAPTAIN_LEVELS,
  CAPTAIN_WAGE_PER_LEVEL,
  captainLevel,
  captainsActive,
  captainWage,
  hasBlueprint,
  experienceToNextLevel,
  refitSlots,
  refitsActive,
  SECOND_TRAIT_LEVEL,
  shipyardIslands,
  type GameState,
  type ShipState,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { sendCommands } from '../../state/session.ts';
import { Button } from '../components/Button.tsx';
import { Card, CardTitle } from '../components/Cards.tsx';
import { muted } from '../components/cardStyles.ts';
import { ProgressBar } from '../components/Section.tsx';
import { formatMoney, formatNumber, islandName, traitText } from '../format.ts';

/** The ship's captain: level, traits, wage; hiring one in port. */
export function Captain({ game, ship }: { game: GameState; ship: ShipState }) {
  if (!captainsActive(game)) return null;
  const docked = ship.location.kind === 'docked';
  const captain = ship.captain;
  const hire = (
    <Button
      variant={captain ? 'secondary' : 'primary'}
      disabled={!docked || game.money < CAPTAIN_HIRE_COST}
      title={!docked ? 'Einstellen geht nur im Hafen' : undefined}
      onClick={() => {
        if (captain && !confirm(`${captain.name} entlassen und neu einstellen?`)) return;
        sendCommands([{ type: 'hireCaptain', shipId: ship.id }]);
      }}
    >
      🧑‍✈️ {captain ? 'Neu einstellen' : 'Einstellen'} · {formatMoney(CAPTAIN_HIRE_COST)}
    </Button>
  );
  if (!captain) {
    return (
      <Card>
        <CardTitle icon="🧑‍✈️">Kapitän</CardTitle>
        <p className={muted}>
          Ein Kapitän sammelt mit jeder Seemeile Erfahrung. Jede Stufe macht das Schiff schneller
          und sparsamer, dazu bringt er eine Eigenschaft mit, ab Stufe {SECOND_TRAIT_LEVEL} eine
          zweite. Lohn: {formatMoney(CAPTAIN_WAGE_PER_LEVEL)} pro Tag und Stufe.
        </p>
        <div className="mt-2 flex justify-end">{hire}</div>
      </Card>
    );
  }
  const level = captainLevel(captain);
  const missing = experienceToNextLevel(captain);
  const from = CAPTAIN_LEVELS[level - 1] ?? 0;
  const to = CAPTAIN_LEVELS[level] ?? from;
  return (
    <Card>
      <CardTitle
        icon="🧑‍✈️"
        aside={<span className="text-xs font-semibold text-sun-400">Stufe {level}</span>}
      >
        {captain.name}
      </CardTitle>
      <ProgressBar value={missing === null ? 1 : (captain.experience - from) / (to - from)} />
      <p className={`mt-2 ${muted}`}>
        {missing === null
          ? 'Höchste Stufe erreicht.'
          : `Noch ${formatNumber(missing)} sm bis Stufe ${level + 1}.`}{' '}
        {level > 1 ? `+${(level - 1) * 2} % Tempo, −${(level - 1) * 2} % Treibstoff. ` : ''}
        Lohn {formatMoney(captainWage(game, ship))}/Tag.
      </p>
      <ul className="mt-2 space-y-1 text-sm">
        {captain.traits.map((t) => (
          <li key={t}>
            ⭐ <span className="font-semibold">{traitText[t].name}</span>
            <span className="text-sand-200/70">: {traitText[t].effect}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-end">{hire}</div>
    </Card>
  );
}

/** Refits: fitted ones and what can be fitted at a shipyard. */
export function Refits({ game, ship }: { game: GameState; ship: ShipState }) {
  const def = definitions.ships[ship.type];
  const all = Object.values(definitions.refits ?? {});
  if (!def || !refitsActive(game) || all.length === 0) return null;
  const fitted = ship.refits ?? [];
  const slots = refitSlots(def);
  const yards = shipyardIslands(game, definitions);
  const atYard = ship.location.kind === 'docked' && yards.includes(ship.location.islandId);
  const available = all.filter((r) => !fitted.includes(r.id));
  const locked = available.filter((r) => !hasBlueprint(game, definitions, r.id));
  const buyable = available.filter((r) => hasBlueprint(game, definitions, r.id));
  return (
    <Card>
      <CardTitle
        icon="🛠️"
        aside={
          <span className="text-xs font-semibold text-sand-200/60">
            {fitted.length}/{slots} Plätze
          </span>
        }
      >
        Nachrüstungen
      </CardTitle>
      {fitted.length > 0 ? (
        <ul className="mb-2 space-y-1 text-sm">
          {fitted.map((id) => {
            const refit = definitions.refits?.[id];
            return (
              <li key={id} className="flex items-center justify-between gap-2">
                <span>
                  ✅ <span className="font-semibold">{refit?.name ?? id}</span>
                  <span className="text-sand-200/70">: {refit?.description}</span>
                </span>
                <Button
                  variant="secondary"
                  className="shrink-0"
                  onClick={() => {
                    if (!confirm(`${refit?.name ?? id} ausbauen? Es gibt kein Geld zurück.`))
                      return;
                    sendCommands([{ type: 'removeRefit', shipId: ship.id, refit: id }]);
                  }}
                >
                  Ausbauen
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {!atYard ? (
        <p className={muted}>
          Einbauen geht in einer Werft: {yards.map((id) => islandName(game, id)).join(', ')}.
        </p>
      ) : fitted.length >= slots ? (
        <p className={muted}>Alle Plätze sind belegt. Baue eine Nachrüstung aus, um zu tauschen.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {buyable.map((refit) => (
            <li key={refit.id} className="flex items-center justify-between gap-2">
              <span>
                <span className="font-semibold">{refit.name}</span>
                <span className="text-sand-200/70">: {refit.description}</span>
              </span>
              <Button
                variant="primary"
                className="shrink-0"
                disabled={game.money < refit.cost}
                onClick={() =>
                  sendCommands([{ type: 'installRefit', shipId: ship.id, refit: refit.id }])
                }
              >
                {formatMoney(refit.cost)}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {locked.length > 0 ? (
        <p className={`mt-2 ${muted}`}>
          📐 Nur mit Bauplan: {locked.map((r) => r.name).join(', ')}.
        </p>
      ) : null}
    </Card>
  );
}
