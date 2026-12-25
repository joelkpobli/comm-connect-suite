import { describe, expect, it, vi } from 'vitest';
import { createVoiceMessage, type VoiceDeps } from '@/lib/weechat/voice-message.server';
import { bytesToBase64, encodeWav, VOICE_SAMPLE_RATE } from '@/lib/weechat/voice-message';
import { giveAudioTrial, giveCameraSwapGift } from '@/lib/weechat/gifts.server';

function ledger(rpcError?: string) {
  const rpc = vi.fn().mockImplementation((name: string) => Promise.resolve({ error: name === 'post_audio_operation' && rpcError ? { message: rpcError } : null }));
  const rows: Record<string, unknown> = { audio_time_transactions: [], balance_validity: null, user_voices: [] };
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'limit']) q[m] = () => q;
    q['maybeSingle'] = () => Promise.resolve({ data: rows[table], error: null });
    q['then'] = (ok: (v: unknown) => unknown) => ok({ data: rows[table], error: null });
    return q;
  };
  return { rpc, rows, admin: { rpc, from } as unknown as VoiceDeps['admin'] };
}
const deps = (admin: VoiceDeps['admin'], extra: Partial<VoiceDeps> = {}): VoiceDeps => ({ admin, userId: 'u', requestId: 'r', keys: { palabra: 'k', deepgram: 'd' },
  voices: async () => [{ id: 'default_high', name: 'Voix féminine', group: 'female' }], speak: async () => new Uint8Array([1, 2]), ...extra });
const text = { mode: 'text' as const, text: 'Bonjour', language: 'fr' as const, voiceId: 'default_high' };
const debits = (rpc: ReturnType<typeof vi.fn>) => rpc.mock.calls.filter(c => c[0] === 'post_audio_operation').map(c => c[1].p_seconds);

describe('Message vocal', () => {
  it('prend 15 secondes sur le solde audio', async () => {
    const l = ledger();
    expect((await createVoiceMessage(text, deps(l.admin))).ok).toBe(true);
    expect(debits(l.rpc)).toEqual([-15]);
  });
  it('rend le temps si la voix ne peut pas être créée', async () => {
    const l = ledger();
    expect(await createVoiceMessage(text, deps(l.admin, { speak: async () => { throw new Error('down'); } }))).toEqual({ ok: false, error: 'failed' });
    expect(debits(l.rpc)).toEqual([-15, 15]);
  });
  it('ne crée rien sans solde', async () => {
    const speak = vi.fn(); const l = ledger('Insufficient audio time');
    expect(await createVoiceMessage(text, deps(l.admin, { speak }))).toEqual({ ok: false, error: 'insufficient' });
    expect(speak).not.toHaveBeenCalled();
  });
  it('refuse un audio de plus de 15 secondes avant tout débit', async () => {
    const l = ledger();
    const audio = bytesToBase64(encodeWav(new Float32Array(16 * VOICE_SAMPLE_RATE)));
    expect(await createVoiceMessage({ mode: 'audio', audio, language: 'fr', voiceId: 'default_high' }, deps(l.admin))).toEqual({ ok: false, error: 'too_long' });
    expect(debits(l.rpc)).toEqual([]);
  });
  it('refuse la voix d’un autre compte', async () => {
    const l = ledger();
    expect(await createVoiceMessage({ ...text, voiceId: 'someone-else' }, deps(l.admin))).toEqual({ ok: false, error: 'voice_unavailable' });
    expect(debits(l.rpc)).toEqual([]);
  });
});

describe('Cadeaux', () => {
  it('offre 1 minute audio à qui n’a jamais acheté', async () => {
    const l = ledger();
    expect(await giveAudioTrial(l.admin, 'u')).toBe(true);
    expect(l.rpc).toHaveBeenCalledWith('post_audio_operation', expect.objectContaining({ p_seconds: 60, p_reference: 'audio-trial:u' }));
  });
  it('n’offre pas l’essai après un achat audio', async () => {
    const l = ledger(); l.rows['audio_time_transactions'] = [{ id: 'x' }];
    expect(await giveAudioTrial(l.admin, 'u')).toBe(false);
    expect(l.rpc).not.toHaveBeenCalled();
  });
  it('offre 10 minutes de Swap Live à l’activation, une seule fois par compte', async () => {
    const l = ledger();
    await giveCameraSwapGift(l.admin, 'u');
    expect(l.rpc).toHaveBeenCalledWith('post_credit_operation', expect.objectContaining({ p_amount: 1200, p_reference: 'camera-swap-gift:u' }));
  });
});
