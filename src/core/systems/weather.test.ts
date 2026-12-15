import { describe, expect, it } from 'vitest';
import { createRng } from '../rng.ts';
import { advance } from '../simulation.ts';
import { newTestGame, testDefs } from '../testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from '../testing/helpers.ts';
import { createWeather, FORECAST_PERIODS, nextWeather, WEATHER_PERIOD_TICKS } from './weather.ts';

describe('weather', () => {
  it('stays calm without risk', () => {
    let rng = createRng(1);
    for (let i = 0; i < 100; i++) {
      const [kind, next] = nextWeather('calm', 0, 0, rng);
      expect(kind).toBe('calm');
      rng = next;
    }
  });

  it('produces storms with risk and a full forecast', () => {
    const [weather] = createWeather(30, 30, createRng(3));
    expect(weather.forecast).toHaveLength(FORECAST_PERIODS);
    let rng = createRng(5);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const [kind, next] = nextWeather('calm', 30, 30, rng);
      seen.add(kind);
      rng = next;
    }
    expect(seen).toEqual(new Set(['calm', 'windy', 'storm']));
  });

  it('moves the forecast forward each period', () => {
    const game = newTestGame();
    game.islands.a!.weather.forecast = ['windy', 'storm', 'calm', 'calm'];
    const state = advance(game, testDefs, WEATHER_PERIOD_TICKS).state;
    expect(state.islands.a!.weather.current).toBe('windy');
    expect(state.islands.a!.weather.forecast.slice(0, 2)).toEqual(['storm', 'calm']);
    expect(state.islands.a!.weather.forecast).toHaveLength(FORECAST_PERIODS);
  });

  it('keeps ships in port during a storm', () => {
    const game = newTestGame();
    game.islands.a!.storage.ore = 5;
    game.islands.a!.weather.current = 'storm';
    const result = advance(withRoute(game, oreAtoB), testDefs, 10);
    expect(firstShip(result.state).port.status).toBe('stormbound');
    expect(result.events.filter((e) => e.type === 'shipStormbound')).toHaveLength(1);

    const calm = result.state;
    calm.islands.a!.weather.current = 'calm';
    expect(firstShip(advance(calm, testDefs, 1).state).location.kind).toBe('sailing');
  });

  it('slows ships down in windy weather', () => {
    const game = newTestGame();
    game.islands.b!.weather.current = 'windy';
    const state = advance(withRoute(game, oreAtoB), testDefs, 1).state;
    const location = firstShip(state).location;
    expect(location.kind === 'sailing' && location.totalTicks).toBe(63); // 50 × 1.25, rounded up
  });
});
