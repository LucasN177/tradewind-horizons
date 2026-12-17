import { emit, sortedKeys, type SimContext } from '../context.ts';
import type { WeatherKind, WeatherState } from '../model/state.ts';
import { nextInt, type RngState } from '../rng.ts';
import { TICKS_PER_HOUR } from '../time.ts';
import { seasonalPercent, STORM_BY_SEASON } from './seasons.ts';

/** Weather changes in fixed periods; the forecast covers the next day. */
export const WEATHER_PERIOD_TICKS = 6 * TICKS_PER_HOUR;
export const FORECAST_PERIODS = 4;
/** Chance (percent) that a storm continues into the next period. */
const STORM_PERSISTENCE = 30;

/** Markov step: the next period's weather depends on the previous one and the island's risks. */
export function nextWeather(
  previous: WeatherKind,
  windRisk: number,
  stormRisk: number,
  rng: RngState,
): [WeatherKind, RngState] {
  const [roll, next] = nextInt(rng, 0, 99);
  let kind: WeatherKind = 'calm';
  if (previous === 'calm') {
    if (roll < stormRisk) kind = 'storm';
    else if (roll < stormRisk + windRisk) kind = 'windy';
  } else if (previous === 'windy') {
    if (roll < stormRisk * 2) kind = 'storm';
    else if (roll < stormRisk * 2 + windRisk * 2) kind = 'windy';
  } else {
    if (stormRisk > 0 && roll < STORM_PERSISTENCE) kind = 'storm';
    else if (roll < STORM_PERSISTENCE + 40) kind = 'windy';
  }
  return [kind, next];
}

export function createWeather(
  windRisk: number,
  stormRisk: number,
  rng: RngState,
): [WeatherState, RngState] {
  const forecast: WeatherKind[] = [];
  let previous: WeatherKind = 'calm';
  let state = rng;
  for (let i = 0; i < FORECAST_PERIODS; i++) {
    const [kind, next] = nextWeather(previous, windRisk, stormRisk, state);
    forecast.push(kind);
    previous = kind;
    state = next;
  }
  return [{ current: 'calm', forecast, windRisk, stormRisk }, state];
}

/** At the start of each period the forecast moves one step forward. */
export function updateWeather(ctx: SimContext): void {
  const { state } = ctx;
  if (state.tick % WEATHER_PERIOD_TICKS !== 0) return;
  const stormPercent = seasonalPercent(state, STORM_BY_SEASON);
  for (const id of sortedKeys(state.islands)) {
    const island = state.islands[id];
    if (!island) continue;
    const weather = island.weather;
    const before = weather.current;
    weather.current = weather.forecast.shift() ?? 'calm';
    const last = weather.forecast[weather.forecast.length - 1] ?? weather.current;
    const stormRisk = Math.round((weather.stormRisk * stormPercent) / 100);
    const [kind, next] = nextWeather(last, weather.windRisk, stormRisk, state.rng);
    weather.forecast.push(kind);
    state.rng = next;
    if (weather.current === 'storm' && before !== 'storm') {
      emit(ctx, { type: 'stormStarted', islandId: island.id });
    }
  }
}
