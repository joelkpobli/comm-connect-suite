import { describe, it, expect } from 'vitest';
import { catalogue, findItem } from '@/lib/weechat/catalog';
import { swapPlans } from '@/lib/weechat/landing-copy';
import { whopVariants } from '@/lib/weechat/whop-variants';

describe('audio packs', () => {
  it.each([['audio-flash', 3900, 30], ['audio-pro', 14900, 120], ['audio-marathon', 34900, 300]])('%s costs %i FCFA for %i minutes', (id, xof, minutes) => {
    const item = findItem(id);
    expect(item?.amountXOF).toBe(xof);
    expect(item?.audioSeconds).toBe(minutes * 60);
    expect(item?.points).toBe(0);
  });
});

describe('AI tokens are gone', () => {
  it('no token pack can be bought', () => expect(catalogue.some(i => i.id.startsWith('tokens-'))).toBe(false));
  it('no Swap Live pack promises tokens', () => {
    for (const p of swapPlans) for (const l of [...p.lines.fr, ...p.lines.en]) expect(l).not.toMatch(/jeton|token/i);
  });
  it('every item on sale has its card price', () => { for (const i of catalogue) expect(whopVariants[i.id], i.id).toBeTruthy(); });
});
