import { describe, expect, it } from 'vitest';
import { toRows } from '../lib/server/stats';

describe('stats', () => {
  it('keeps the five counted kinds and names their sources', () => {
    expect(
      toRows([
        { day: '2026-12-24', kind: 'view', source: 'X', n: '4' },
        { day: '2026-12-24', kind: 'turn', source: null, n: 2 },
        { day: '2026-12-24', kind: 'error', source: null, n: 9 },
        { day: '2026-12-24', kind: 'readback', source: null, n: 1 },
      ]),
    ).toEqual([
      { day: '2026-12-24', metric: 'views', source: 'x', value: 4 },
      { day: '2026-12-24', metric: 'turns', source: 'direct', value: 2 },
    ]);
  });
});
