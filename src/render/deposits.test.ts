import { describe, expect, it } from 'vitest';
import { definitions } from '../data/index.ts';
import { depositIcon, depositIcons, depositResource } from './deposits.ts';

describe('deposits', () => {
  it('has its own symbol and raw material for every deposit-bound building', () => {
    const deposits = Object.values(definitions.buildings).filter((b) => b.requiresDeposit);
    const icons = deposits.map((b) => depositIcon(b.id));
    expect(icons).not.toContain('◆');
    expect(new Set(icons).size).toBe(icons.length);
    expect(depositResource('ironMine')).toBe('Eisenerz');
  });

  it('joins the symbols of an island', () => {
    expect(depositIcons(['forestry', 'fishery'])).toBe('🌲🐟');
    expect(depositIcons([])).toBe('');
  });
});
