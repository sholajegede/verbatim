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

describe('possible mishearings', () => {
  it('flags sound-alike letters and teen/ty numbers only', async () => {
    const { mayBeMisheard } = await import('@/lib/server/check');
    expect(mayBeMisheard('I start with K G', 'he started with K J')).toBe(false);
    expect(mayBeMisheard('starts with K G', 'starts with K J')).toBe(true);
    expect(mayBeMisheard('paid ₦15,000', 'paid ₦50,000')).toBe(true);
    expect(mayBeMisheard('paid ₦250,000 in January', 'paid ₦150,000 in January')).toBe(false);
    expect(mayBeMisheard('it was 13', 'it was 30')).toBe(true);
    expect(mayBeMisheard('went to Ikeja', 'went home')).toBe(false);
  });

  it('adds the warning to the note when it applies', async () => {
    const { settle } = await import('@/lib/server/check');
    const out = settle({ verdict: 'changed', omitted: [], added: [], changed: [{ witness: 'paid ₦15,000', interpreter: 'paid ₦50,000' }], note: 'The amount differs.' });
    expect(out.note).toContain('may be a mishearing');
    const real = settle({ verdict: 'changed', omitted: [], added: [], changed: [{ witness: 'paid ₦250,000', interpreter: 'paid ₦150,000' }], note: 'The amount differs.' });
    expect(real.note).not.toContain('mishearing');
  });
});
