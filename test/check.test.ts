import { describe, expect, it } from 'vitest';
import { settle } from '@/lib/server/check';

describe('settle', () => {
  it('marks a rendering with omissions as incomplete', () => {
    const check = settle({ verdict: 'faithful', omitted: ['closed the shop at seven'], added: [], changed: [], note: 'x' });
    expect(check.verdict).toBe('incomplete');
  });

  it('marks any change or addition as changed', () => {
    expect(settle({ verdict: 'faithful', omitted: [], added: ['went home'], changed: [], note: '' }).verdict).toBe('changed');
    expect(
      settle({ verdict: 'incomplete', omitted: [], added: [], changed: [{ witness: 'Ikeja', interpreter: 'home' }], note: '' })
        .verdict,
    ).toBe('changed');
  });

  it('drops empty items and calls a clean rendering faithful', () => {
    const check = settle({ verdict: 'changed', omitted: [' '], added: [''], changed: [{ witness: '', interpreter: ' ' }], note: ' ok ' });
    expect(check).toEqual({ verdict: 'faithful', omitted: [], added: [], changed: [], note: 'ok' });
  });
});
