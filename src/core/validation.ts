import type { GameDefinitions, GoodAmount, ScenarioDef } from './model/definitions.ts';

function isNonNegInt(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function isPosInt(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

/** Checks references and integer constraints of the static game data. Returns error messages. */
export function validateDefinitions(defs: GameDefinitions): string[] {
  const errors: string[] = [];
  const checkAmounts = (owner: string, list: readonly GoodAmount[]) => {
    for (const item of list) {
      if (!defs.goods[item.good]) errors.push(`${owner}: unknown good "${item.good}"`);
      if (!isPosInt(item.amount)) errors.push(`${owner}: amount must be a positive integer`);
    }
  };

  for (const [key, good] of Object.entries(defs.goods)) {
    if (good.id !== key) errors.push(`good ${key}: id mismatch`);
  }
  for (const [key, b] of Object.entries(defs.buildings)) {
    if (b.id !== key) errors.push(`building ${key}: id mismatch`);
    if (!isNonNegInt(b.cost) || !isNonNegInt(b.upkeepPerDay)) {
      errors.push(`building ${key}: cost/upkeep must be non-negative integers`);
    }
    if (!isPosInt(b.cycleTicks)) errors.push(`building ${key}: cycleTicks must be positive`);
    if (b.outputs.length === 0) errors.push(`building ${key}: needs at least one output`);
    checkAmounts(`building ${key} inputs`, b.inputs);
    checkAmounts(`building ${key} outputs`, b.outputs);
  }
  for (const [key, s] of Object.entries(defs.ships)) {
    if (s.id !== key) errors.push(`ship ${key}: id mismatch`);
    if (!isNonNegInt(s.cost) || !isNonNegInt(s.upkeepPerDay)) {
      errors.push(`ship ${key}: cost/upkeep must be non-negative integers`);
    }
    if (!isPosInt(s.capacity) || !isPosInt(s.speedPerDay)) {
      errors.push(`ship ${key}: capacity/speed must be positive integers`);
    }
    if (![s.fuelPerDay, s.wearPerDay, s.repairCostPerPoint].every(isNonNegInt)) {
      errors.push(`ship ${key}: fuel/wear/repair must be non-negative integers`);
    }
  }
  if (defs.ports.length === 0) errors.push('ports: at least one port level is required');
  defs.ports.forEach((p, i) => {
    const numbers = [
      p.unitsPerHour,
      p.baseHandlingTicks,
      p.demurragePerHour,
      p.upgradeCost,
      p.upkeepPerDay,
    ];
    if (!isPosInt(p.berths) || !numbers.every(isNonNegInt)) {
      errors.push(`port level ${i}: needs positive berths and non-negative integers`);
    }
  });
  return errors;
}

export function validateScenario(defs: GameDefinitions, scenario: ScenarioDef): string[] {
  const errors: string[] = [];
  const islandIds = new Set<string>();
  if (!isNonNegInt(scenario.startMoney)) errors.push('scenario: startMoney must be an integer');
  if (!isPosInt(scenario.fuelBasePrice)) errors.push('scenario: fuelBasePrice must be positive');
  if (!isNonNegInt(scenario.eventChancePercent) || scenario.eventChancePercent > 100) {
    errors.push('scenario: eventChancePercent must be 0–100');
  }

  for (const island of scenario.islands) {
    const where = `island ${island.id}`;
    if (islandIds.has(island.id)) errors.push(`${where}: duplicate id`);
    islandIds.add(island.id);
    if (!Number.isInteger(island.position.x) || !Number.isInteger(island.position.y)) {
      errors.push(`${where}: position must be integers`);
    }
    if (!isNonNegInt(island.buildSlots)) errors.push(`${where}: buildSlots must be an integer`);
    if (!isPosInt(island.storageCapacity))
      errors.push(`${where}: storageCapacity must be positive`);
    if ((island.buildings?.length ?? 0) > island.buildSlots)
      errors.push(`${where}: too many buildings`);
    const level = island.portLevel ?? 0;
    if (!Number.isInteger(level) || level < 0 || level >= defs.ports.length) {
      errors.push(`${where}: invalid portLevel`);
    }
    const wind = island.windRisk ?? 0;
    const storm = island.stormRisk ?? 0;
    if (!isNonNegInt(wind) || !isNonNegInt(storm) || wind + storm > 100) {
      errors.push(`${where}: windRisk/stormRisk must be integers with a sum of at most 100`);
    }
    for (const type of island.buildings ?? []) {
      if (!defs.buildings[type]) errors.push(`${where}: unknown building "${type}"`);
    }
    for (const item of island.storage ?? []) {
      if (!defs.goods[item.good]) errors.push(`${where}: unknown good "${item.good}"`);
      if (!isNonNegInt(item.amount) || item.amount > island.storageCapacity) {
        errors.push(`${where}: invalid storage amount for "${item.good}"`);
      }
    }
    for (const m of island.market) {
      if (!defs.goods[m.good]) errors.push(`${where}: market has unknown good "${m.good}"`);
      const numbers = [m.basePrice, m.targetStock, m.stock, m.supplyPerDay, m.demandPerDay];
      if (!numbers.every(isNonNegInt) || m.basePrice === 0) {
        errors.push(`${where}: market "${m.good}" needs non-negative integers and a base price`);
      }
    }
  }
  for (const [i, t] of scenario.contractTemplates.entries()) {
    const where = `contract template ${i}`;
    if (!defs.goods[t.good]) errors.push(`${where}: unknown good "${t.good}"`);
    if (!islandIds.has(t.islandId)) errors.push(`${where}: unknown island "${t.islandId}"`);
    const market = scenario.islands.find((isl) => isl.id === t.islandId)?.market;
    if (market && !market.some((m) => m.good === t.good)) {
      errors.push(`${where}: destination has no market for "${t.good}"`);
    }
    if (!isPosInt(t.minAmount) || !isPosInt(t.maxAmount) || t.maxAmount < t.minAmount) {
      errors.push(`${where}: invalid amount range`);
    }
    if (!isNonNegInt(t.premiumPercent) || !isPosInt(t.durationDays)) {
      errors.push(`${where}: invalid premium or duration`);
    }
  }
  for (const ship of scenario.ships) {
    if (!defs.ships[ship.type]) errors.push(`ship ${ship.name}: unknown type "${ship.type}"`);
    if (!islandIds.has(ship.islandId)) errors.push(`ship ${ship.name}: unknown island`);
  }
  return errors;
}
