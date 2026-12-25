import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { aiTaskCost, aiTaskReference, CHARACTER_SWAP_MAX_SECONDS } from '@/lib/weechat/ai-pricing';
import { getAdapter, AdapterUnavailable } from '@/lib/weechat/ai-adapters.server';
import { isAiTaskAvailable } from '@/lib/weechat/ai-availability';
describe('video transformation', () => {
  it('keeps transformation available alongside the approved talking photo', () => { expect(isAiTaskAvailable('character_swap')).toBe(true); expect(isAiTaskAvailable('talking_photo')).toBe(true); });
  it('costs 5 points per second', () => expect(aiTaskCost('character_swap', 10)).toBe(50));
  it('accepts the chosen maximum of 15 seconds for 75 points', () => { expect(CHARACTER_SWAP_MAX_SECONDS).toBe(15); expect(aiTaskCost('character_swap', 15)).toBe(75); });
  it('rejects a video over 15 s', () => expect(() => aiTaskCost('character_swap', 16)).toThrow());
  it('refund reference differs from debit', () => expect(aiTaskReference('character_swap', 'u', 't', true)).not.toBe(aiTaskReference('character_swap', 'u', 't')));
  it('fails closed without provider', () => {
    for (const n of ['VIDU_API_KEY', 'VIDU_API_KEY_2', 'VIDU_API_KEY_3', 'REPLICATE_API_TOKEN']) vi.stubEnv(n, '');
    expect(() => getAdapter('character_swap')).toThrow(AdapterUnavailable);
    expect(() => getAdapter('character_swap', 'replicate')).toThrow(AdapterUnavailable);
  });
});

describe('video transformation on Vidu', () => {
  const rpc = vi.fn(async () => ({ error: null }));
  let provider: Record<string, unknown> = {};
  let balances: number[] = [];
  const sent: { url: string; auth: string; body: string }[] = [];
  beforeEach(() => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-signing');
    vi.stubEnv('VIDU_API_KEY', 'k1'); vi.stubEnv('VIDU_API_KEY_2', 'k2'); vi.stubEnv('VIDU_API_KEY_3', '');
    rpc.mockClear(); sent.length = 0; balances = [3, 900]; provider = { state: 'processing' };
    vi.doMock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc } }));
    vi.doMock('@/lib/weechat/provider-usage.server', () => ({ isModulePaused: async () => false, recordProviderEvent: async () => {} }));
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
      const auth = (init.headers as Record<string, string> | undefined)?.['Authorization'] ?? '';
      sent.push({ url, auth, body: typeof init.body === 'string' ? init.body : '' });
      if (url.endsWith('/ent/v2/credits')) return Response.json({ remains: [{ type: 'metered', credit_remain: balances[auth.endsWith('k1') ? 0 : 1] }] });
      if (url.endsWith('/tools/v2/files/uploads')) return Response.json({ id: '7', put_url: 'https://storage.test/put' });
      if (url === 'https://storage.test/put') return new Response(null, { headers: { etag: '"abc"' } });
      if (url.endsWith('/finish')) return Response.json({ uri: 'ssupload:?id=7' });
      if (url.endsWith('/ent/s_editing/offline')) return Response.json({ task_id: '42', state: 'created' });
      if (url.endsWith('/ent/v2/img2video')) return Response.json({ task_id: '43', state: 'created' });
      return Response.json(provider);
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

  it('uses the first account able to pay the whole clip and reads the result from it', async () => {
    const { getAdapter } = await import('@/lib/weechat/ai-adapters.server');
    const a = getAdapter('character_swap');
    const job = await a.submitCharacterSwap({ video: new Uint8Array([1]), characterImage: 'data:image/png;base64,AA==', seconds: 10 });
    expect(job.providerJobId).toBe('vidu:2:42');
    provider = { state: 'success', creations: [{ url: 'https://video.test/out.mp4' }] };
    expect(await a.status(job.providerJobId)).toEqual({ state: 'completed', resultUrls: ['https://video.test/out.mp4'] });
    expect(sent.at(-1)?.auth).toBe('k2');
  });
  it('keeps the video’s scenery unless the photo’s is chosen, and the lips either way', async () => {
    const { getAdapter } = await import('@/lib/weechat/ai-adapters.server');
    const prompts: string[] = [];
    for (const scenery of [undefined, 'photo'] as const) {
      await getAdapter('character_swap').submitCharacterSwap({ video: new Uint8Array([1]), characterImage: 'data:image/png;base64,AA==', seconds: 4, ...(scenery ? { scenery } : {}) });
      prompts.push((JSON.parse(sent.at(-1)?.body ?? '{}') as { actions: { prompt: string }[] }).actions[0]?.prompt ?? '');
    }
    expect(prompts[0]).toContain('Keep the original background');
    expect(prompts[1]).toContain('background with the scene behind the character');
    for (const p of prompts) expect(p).toContain('lip movements');
  });
  it('gives the points back when the provider cannot finish the video', async () => {
    const tasks = await import('@/lib/weechat/ai-tasks.server');
    const started = await tasks.run('character_swap', 'u', 4, (a) => a.submitCharacterSwap({ video: new Uint8Array([1]), characterImage: 'data:image/png;base64,AA==', seconds: 4 }));
    if (!started.ok) throw new Error(started.error);
    expect(await tasks.taskStatus('u', 'character_swap', started.providerJobId)).toEqual({ state: 'processing' });
    expect(rpc).toHaveBeenCalledTimes(1);
    provider = { state: 'failed', err_code: 'AuditSubmitIllegal' };
    expect(await tasks.taskStatus('u', 'character_swap', started.providerJobId)).toMatchObject({ state: 'failed', refunded: true });
    expect(rpc).toHaveBeenLastCalledWith('post_credit_operation', expect.objectContaining({ p_amount: 20, p_kind: 'refund', p_reference: `ai:refund:character_swap:u:${started.taskId}` }));
  });

  it('charges 250 points for a 10-second talking photo and refunds the same reference on failure', async () => {
    const tasks = await import('@/lib/weechat/ai-tasks.server');
    const started = await tasks.run('talking_photo', 'owner', 10, a => a.submitTalkingPhoto({ image: 'data:image/png;base64,YQ==', script: 'Bonjour !', seconds: 10, language: 'fr', voice: 'female' }));
    if (!started.ok) throw new Error(started.error);
    expect(started.cost).toBe(250);
    expect(rpc).toHaveBeenCalledWith('post_credit_operation', expect.objectContaining({ p_amount: -250, p_reason: 'Photo parlante', p_reference: `ai:talking_photo:owner:${started.taskId}` }));
    const request = JSON.parse(sent.find(s => s.url.endsWith('/img2video'))?.body ?? '{}') as Record<string, unknown>;
    expect(request).toMatchObject({ model: 'viduq3-turbo', duration: 10, audio: true, resolution: '720p', images: ['data:image/png;base64,YQ=='] });
    expect(request['prompt']).toContain('French');
    expect(request['prompt']).toContain('Bonjour !');
    expect(await tasks.taskStatus('other-user', 'talking_photo', started.providerJobId)).toMatchObject({ error: 'not_found' });
    expect(await tasks.taskStatus('owner', 'character_swap', started.providerJobId)).toMatchObject({ error: 'not_found' });
    provider = { state: 'failed' };
    for (let i = 0; i < 2; i++) {
      expect(await tasks.taskStatus('owner', 'talking_photo', started.providerJobId)).toMatchObject({ state: 'failed', refunded: true });
      expect(rpc).toHaveBeenLastCalledWith('post_credit_operation', expect.objectContaining({ p_amount: 250, p_reference: `ai:refund:talking_photo:owner:${started.taskId}` }));
    }
  });

  it('refunds a refused talking photo submission without leaking provider details to the caller', async () => {
    const tasks = await import('@/lib/weechat/ai-tasks.server');
    const result = await tasks.run('talking_photo', 'owner', 5, async () => { throw new Error('provider_billing'); });
    expect(result).toEqual({ ok: false, error: 'provider_billing' });
    expect(rpc).toHaveBeenLastCalledWith('post_credit_operation', expect.objectContaining({ p_amount: 125, p_kind: 'refund', p_reason: 'Remboursement — Photo parlante' }));
  });

  it('fails before debit when no talking-photo provider is configured', async () => {
    for (const n of ['VIDU_API_KEY', 'VIDU_API_KEY_2', 'VIDU_API_KEY_3']) vi.stubEnv(n, '');
    const tasks = await import('@/lib/weechat/ai-tasks.server');
    const submit = vi.fn();
    expect(await tasks.run('talking_photo', 'owner', 5, submit)).toEqual({ ok: false, error: 'provider_not_configured' });
    expect(rpc).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
    expect(() => getAdapter('talking_photo', 'replicate')).toThrow(AdapterUnavailable);
  });
});
