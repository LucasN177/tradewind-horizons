import { describe, expect, it } from 'vitest';
import { parseChangelog, releases, releasesSince } from './changelog.ts';

describe('changelog', () => {
  it('parses versions, dates and items', () => {
    expect(
      parseChangelog('# X\n\n## 1.1.0 – 2026-02-01\n\n- a\n- b\n\n## 1.0.0 - 2026-01-01\n- c\n'),
    ).toEqual([
      { version: '1.1.0', date: '2026-02-01', items: ['a', 'b'] },
      { version: '1.0.0', date: '2026-01-01', items: ['c'] },
    ]);
  });

  it('starts with the version in package.json', () => {
    expect(releases[0]?.version).toBe(__APP_VERSION__);
    expect(releases[0]?.items.length).toBeGreaterThan(0);
  });

  it('lists what is new since a version', () => {
    expect(releasesSince('0.4.0').map((r) => r.version)).toEqual([
      '0.33.0',
      '0.32.2',
      '0.32.1',
      '0.32.0',
      '0.31.0',
      '0.30.4',
      '0.30.3',
      '0.30.2',
      '0.30.1',
      '0.30.0',
      '0.29.0',
      '0.28.1',
      '0.28.0',
      '0.27.2',
      '0.27.1',
      '0.27.0',
      '0.26.0',
      '0.25.0',
      '0.24.0',
      '0.23.0',
      '0.22.0',
      '0.21.0',
      '0.20.0',
      '0.19.0',
      '0.18.0',
      '0.17.0',
      '0.16.0',
      '0.15.0',
      '0.14.0',
      '0.13.0',
      '0.12.0',
      '0.11.0',
      '0.10.0',
      '0.9.1',
      '0.9.0',
      '0.8.1',
      '0.8.0',
      '0.7.9',
      '0.7.8',
      '0.7.7',
      '0.7.6',
      '0.7.5',
      '0.7.4',
      '0.7.3',
      '0.7.2',
      '0.7.1',
      '0.7.0',
      '0.6.12',
      '0.6.11',
      '0.6.10',
      '0.6.9',
      '0.6.8',
      '0.6.7',
      '0.6.6',
      '0.6.5',
      '0.6.4',
      '0.6.3',
      '0.6.2',
      '0.6.1',
      '0.6.0',
      '0.5.0',
    ]);
    expect(releasesSince(releases[0]!.version)).toEqual([]);
  });
});
