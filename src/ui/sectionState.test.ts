import { describe, expect, it } from 'vitest';
import { isSectionOpen, toggleSection } from './sectionState.ts';

describe('collapsible sections', () => {
  it('start collapsed and toggle open and closed', () => {
    expect(isSectionOpen('test.a')).toBe(false);
    toggleSection('test.a');
    expect(isSectionOpen('test.a')).toBe(true);
    expect(isSectionOpen('test.b')).toBe(false);
    toggleSection('test.a');
    expect(isSectionOpen('test.a')).toBe(false);
  });
});
