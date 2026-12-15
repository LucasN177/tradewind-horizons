import type { GoodDef } from '../core/index.ts';

export const goods = {
  grain: { id: 'grain', name: 'Getreide' },
  flour: { id: 'flour', name: 'Mehl' },
  bread: { id: 'bread', name: 'Brot' },
} as const satisfies Record<string, GoodDef>;

export type KnownGoodId = keyof typeof goods;
