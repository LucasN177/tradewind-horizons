import {
  buyPrice,
  freeBuildSlots,
  sellPrice,
  type GameState,
  type IslandState,
} from '../../core/index.ts';
import { definitions } from '../../data/index.ts';
import { select, sendCommands } from '../../state/session.ts';
import { Button } from '../components/Button.tsx';
import { ProgressBar, Section } from '../components/Section.tsx';
import { buildingName, buildingStatusText, formatMoney, goodName } from '../format.ts';

const TRADE_STEP = 10;

function Storage({ island }: { island: IslandState }) {
  const goods = Object.keys(definitions.goods);
  return (
    <Section
      title="Lager"
      aside={
        <span className="text-xs text-sand-200/60">je Ware max. {island.storageCapacity}</span>
      }
    >
      <ul className="grid grid-cols-3 gap-2 text-sm">
        {goods.map((good) => (
          <li key={good} className="rounded-lg bg-sea-950/60 px-2 py-1.5">
            <div className="text-xs text-sand-200/60">{goodName(good)}</div>
            <div className="font-semibold tabular-nums">{island.storage[good] ?? 0}</div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Market({ game, island }: { game: GameState; island: IslandState }) {
  return (
    <Section title="Markt">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-sand-200/60">
          <tr>
            <th className="font-normal">Ware</th>
            <th className="text-right font-normal">Verkauf</th>
            <th className="text-right font-normal">Einkauf</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {Object.entries(island.market).map(([good, market]) => {
            const stock = island.storage[good] ?? 0;
            const sellAmount = Math.min(TRADE_STEP, stock);
            const canBuy = market.stock >= TRADE_STEP && game.money > 0;
            return (
              <tr key={good} className="border-t border-white/5">
                <td className="py-1.5">{goodName(good)}</td>
                <td className="text-right tabular-nums">{formatMoney(sellPrice(market))}</td>
                <td className="text-right tabular-nums">{formatMoney(buyPrice(market))}</td>
                <td className="flex justify-end gap-1 py-1">
                  <Button
                    className="min-h-8 px-2 text-xs"
                    disabled={stock === 0}
                    onClick={() =>
                      sendCommands([
                        { type: 'sellGoods', islandId: island.id, good, amount: stock },
                      ])
                    }
                    title="Gesamten Lagerbestand verkaufen"
                  >
                    Alles verk.
                  </Button>
                  <Button
                    className="min-h-8 px-2 text-xs"
                    disabled={sellAmount === 0}
                    onClick={() =>
                      sendCommands([
                        { type: 'sellGoods', islandId: island.id, good, amount: sellAmount },
                      ])
                    }
                  >
                    −{TRADE_STEP}
                  </Button>
                  <Button
                    className="min-h-8 px-2 text-xs"
                    disabled={!canBuy}
                    onClick={() =>
                      sendCommands([
                        { type: 'buyGoods', islandId: island.id, good, amount: TRADE_STEP },
                      ])
                    }
                  >
                    +{TRADE_STEP}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs text-sand-200/50">
        Verkauf: was der Markt dir zahlt. Einkauf: was du zahlst. Jede gehandelte Einheit verschiebt
        den Preis.
      </p>
    </Section>
  );
}

function Buildings({ game, island }: { game: GameState; island: IslandState }) {
  const buildings = Object.values(game.buildings).filter((b) => b.islandId === island.id);
  return (
    <Section
      title="Gebäude"
      aside={
        <span className="text-xs text-sand-200/60">
          {freeBuildSlots(game, island)} von {island.buildSlots} Plätzen frei
        </span>
      }
    >
      {buildings.length === 0 ? (
        <p className="text-sm text-sand-200/60">Noch keine Gebäude.</p>
      ) : null}
      <ul className="space-y-2">
        {buildings.map((building) => {
          const def = definitions.buildings[building.type];
          const warn = building.status === 'missing_input' || building.status === 'output_blocked';
          return (
            <li key={building.id} className="space-y-1 rounded-lg bg-sea-950/60 p-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">{buildingName(building.type)}</div>
                  <div className={`text-xs ${warn ? 'text-sun-400' : 'text-sand-200/60'}`}>
                    {buildingStatusText[building.status]}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  className="min-h-8 text-xs"
                  onClick={() =>
                    sendCommands([
                      {
                        type: 'setBuildingActive',
                        buildingId: building.id,
                        active: !building.active,
                      },
                    ])
                  }
                >
                  {building.active ? 'Pausieren' : 'Starten'}
                </Button>
              </div>
              {def ? (
                <ProgressBar value={building.running ? building.progress / def.cycleTicks : 0} />
              ) : null}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function recipe(
  inputs: readonly { good: string; amount: number }[],
  outputs: readonly { good: string; amount: number }[],
): string {
  const list = (items: readonly { good: string; amount: number }[]) =>
    items.map((i) => `${i.amount} ${goodName(i.good)}`).join(' + ');
  return inputs.length ? `${list(inputs)} → ${list(outputs)}` : `→ ${list(outputs)}`;
}

function Build({ game, island }: { game: GameState; island: IslandState }) {
  const free = freeBuildSlots(game, island);
  return (
    <Section title="Bauen">
      <ul className="space-y-2">
        {Object.values(definitions.buildings).map((def) => (
          <li key={def.id} className="flex items-center justify-between gap-2 text-sm">
            <div>
              <div className="font-medium">{def.name}</div>
              <div className="text-xs text-sand-200/60">
                {recipe(def.inputs, def.outputs)} · Unterhalt {formatMoney(def.upkeepPerDay)}/Tag
              </div>
            </div>
            <Button
              disabled={free === 0 || game.money < def.cost}
              onClick={() =>
                sendCommands([{ type: 'buildBuilding', islandId: island.id, buildingType: def.id }])
              }
            >
              {formatMoney(def.cost)}
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Harbor({ game, island }: { game: GameState; island: IslandState }) {
  const docked = Object.values(game.ships).filter(
    (s) => s.location.kind === 'docked' && s.location.islandId === island.id,
  );
  return (
    <Section title="Hafen">
      {docked.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {docked.map((ship) => (
            <li key={ship.id}>
              <Button variant="ghost" onClick={() => select({ kind: 'ship', id: ship.id })}>
                ⛵ {ship.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-sand-200/60">Kein Schiff im Hafen.</p>
      )}
      <ul className="space-y-2">
        {Object.values(definitions.ships).map((def) => (
          <li key={def.id} className="flex items-center justify-between gap-2 text-sm">
            <div>
              <div className="font-medium">{def.name} kaufen</div>
              <div className="text-xs text-sand-200/60">
                {def.capacity} Einheiten · Unterhalt {formatMoney(def.upkeepPerDay)}/Tag
              </div>
            </div>
            <Button
              disabled={game.money < def.cost}
              onClick={() =>
                sendCommands([
                  {
                    type: 'buyShip',
                    shipType: def.id,
                    islandId: island.id,
                    name: `${def.name} ${Object.keys(game.ships).length + 1}`,
                  },
                ])
              }
            >
              {formatMoney(def.cost)}
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function IslandPanel({ game, island }: { game: GameState; island: IslandState }) {
  return (
    <div className="space-y-5">
      <Storage island={island} />
      <Buildings game={game} island={island} />
      <Market game={game} island={island} />
      <Build game={game} island={island} />
      <Harbor game={game} island={island} />
    </div>
  );
}
