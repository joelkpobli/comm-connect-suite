import { describe, expect, it, vi } from 'vitest';
import { createVoiceMessage, voiceAccess, type VoiceDeps } from '@/lib/weechat/voice-message.server';
import { base64ToBytes, bytesToBase64, encodeWav, VOICE_SAMPLE_RATE } from '@/lib/weechat/voice-message';
import { giveCameraSwapGift } from '@/lib/weechat/gifts.server';
import { mp3Seconds } from '@/lib/weechat/mp3';

/** A frame of speech: MPEG-2 layer III, 24 kHz mono, 64 kbit/s, 192 bytes for 24 ms. */
const speech = (seconds: number) => {
  const frames = Math.round(seconds / 0.024); const out = new Uint8Array(frames * 192);
  for (let i = 0; i < frames; i++) out.set([0xff, 0xf3, 0x84, 0xc0], i * 192);
  return out;
};
function ledger(rpcError?: string) {
  const rpc = vi.fn().mockImplementation((name: string) => Promise.resolve({ error: name === 'post_audio_operation' && rpcError ? { message: rpcError } : null }));
  // By default the account has bought an Audio pack; `trials` is the voice_trials table.
  const rows: Record<string, unknown> = { audio_time_transactions: [{ reference: 'sebpay:1' }], balance_validity: null, user_voices: [] };
  const trials = new Set<string>();
  const from = (table: string) => {
    let removing = false;
    const q: Record<string, unknown> = {};
    const data = () => table === 'voice_trials' ? ([...trials][0] ? { user_id: 'u' } : null) : rows[table];
    for (const m of ['select', 'limit', 'in', 'gt']) q[m] = () => q;
    q['eq'] = (_c: string, v: string) => { if (removing) trials.delete(v); return q; };
    q['delete'] = () => { removing = true; return q; };
    q['insert'] = (row: { user_id: string }) => {
      if (trials.has(row.user_id)) return Promise.resolve({ error: { code: '23505' } });
      trials.add(row.user_id); return Promise.resolve({ error: null });
    };
    q['maybeSingle'] = () => Promise.resolve({ data: data(), error: null });
    q['then'] = (ok: (v: unknown) => unknown) => ok({ data: data(), error: null });
    return q;
  };
  return { rpc, rows, trials, admin: { rpc, from } as unknown as VoiceDeps['admin'] };
}
const deps = (admin: VoiceDeps['admin'], extra: Partial<VoiceDeps> = {}): VoiceDeps => ({ admin, userId: 'u', requestId: 'r', keys: { palabra: 'k', deepgram: 'd' },
  voices: async () => [{ id: 'default_high', name: 'Voix féminine', group: 'female' }], speak: async () => speech(12), ...extra });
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

describe('Essai gratuit de Message Vocal', () => {
  const unpaid = (rpcError?: string) => { const l = ledger(rpcError); l.rows['audio_time_transactions'] = []; return l; };
  const seconds = (audio: string) => mp3Seconds(base64ToBytes(audio));
  it('donne un seul message de 5 secondes, sans rien débiter', async () => {
    const l = unpaid();
    const first = await createVoiceMessage(text, deps(l.admin));
    if (!first.ok) throw new Error(first.error);
    expect(first.trial).toBe(true);
    expect(seconds(first.audio)).toBeGreaterThan(4.9);
    expect(seconds(first.audio)).toBeLessThanOrEqual(5);
    const speak = vi.fn();
    expect(await createVoiceMessage(text, deps(l.admin, { speak }))).toEqual({ ok: false, error: 'trial_used' });
    expect(speak).not.toHaveBeenCalled();
    expect(debits(l.rpc)).toEqual([]);
  });
  it('rend l’essai si la voix ne peut pas être créée', async () => {
    const l = unpaid();
    await createVoiceMessage(text, deps(l.admin, { speak: async () => { throw new Error('down'); } }));
    expect(l.trials.size).toBe(0);
  });
  it('ne compte pas l’ancienne minute offerte comme un achat', async () => {
    const l = ledger(); l.rows['audio_time_transactions'] = [{ reference: 'audio-trial:u' }];
    expect(await voiceAccess(l.admin, 'u')).toEqual({ paid: false, trialUsed: false });
  });
  it('donne des messages entiers à qui a acheté du temps audio', async () => {
    const l = ledger();
    const made = await createVoiceMessage(text, deps(l.admin));
    if (!made.ok) throw new Error(made.error);
    expect(made.trial).toBe(false);
    expect(seconds(made.audio)).toBeGreaterThan(11);
  });
});

describe('Cadeaux', () => {
  it('offre 10 minutes de Swap Live à l’activation, une seule fois par compte', async () => {
    const l = ledger();
    await giveCameraSwapGift(l.admin, 'u');
    expect(l.rpc).toHaveBeenCalledWith('post_credit_operation', expect.objectContaining({ p_amount: 1200, p_reference: 'camera-swap-gift:u' }));
  });
});
