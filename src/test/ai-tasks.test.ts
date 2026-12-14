import { describe, it, expect } from 'vitest';
import { aiTaskCost, aiTaskReference, CHARACTER_SWAP_MAX_SECONDS } from '@/lib/weechat/ai-pricing';
import { getAdapter, AdapterUnavailable } from '@/lib/weechat/ai-adapters.server';
import { isAiTaskAvailable } from '@/lib/weechat/ai-availability';
describe('video transformation', () => {
  it('is the only async creation on offer', () => expect(isAiTaskAvailable('character_swap')).toBe(true));
  it('costs 5 points per second', () => expect(aiTaskCost('character_swap', 10)).toBe(50));
  it('accepts the chosen maximum of 15 seconds for 75 points', () => { expect(CHARACTER_SWAP_MAX_SECONDS).toBe(15); expect(aiTaskCost('character_swap', 15)).toBe(75); });
  it('rejects a video over 15 s', () => expect(() => aiTaskCost('character_swap', 16)).toThrow());
  it('refund reference differs from debit', () => expect(aiTaskReference('character_swap', 'u', 't', true)).not.toBe(aiTaskReference('character_swap', 'u', 't')));
  it('fails closed without provider', () => { const t = process.env['REPLICATE_API_TOKEN']; delete process.env['REPLICATE_API_TOKEN']; expect(() => getAdapter('character_swap')).toThrow(AdapterUnavailable); if (t) process.env['REPLICATE_API_TOKEN'] = t; });
});
