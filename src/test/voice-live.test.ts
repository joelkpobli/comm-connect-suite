import { describe, expect, it } from 'vitest';
import { openVoice, voiceEntitled, type VoiceCall, type VoiceDeps } from '@/lib/weechat/voice-live.server';

const T0 = Date.parse('2026-12-09T12:00:00Z');
const paidAgo = (seconds: number) => new Date(T0 - seconds * 1000).toISOString();
const call = (over: Partial<VoiceCall> = {}): VoiceCall => ({ live_id: 'L1', mode: 'voice', last_paid_at: paidAgo(5), voice_session: null, ...over });

function world(current: VoiceCall | null, opts: { create?: boolean; save?: boolean; custom?: string } = {}) {
  const log = { created: 0, revoked: [] as string[], saved: [] as (string | null)[], kinds: [] as string[] };
  const deps: VoiceDeps = {
    now: () => T0,
    call: async () => current,
    save: async (_id, kind, s) => { log.kinds.push(kind); log.saved.push(s); return opts.save ?? true; },
    customVoice: async () => opts.custom ?? null,
    create: async () => { log.created += 1; return opts.create === false ? { ok: false, error: 'provider_rejected' } : { ok: true, id: 'S-NEW', token: 'tok', wsUrl: 'wss://voice' }; },
    revoke: async (id) => { log.revoked.push(id); return true; },
  };
  return { deps, log };
}

describe('translated voice of a Swap Live call', () => {
  it('is only available while the call is open in the voice mode and a block was paid in the last 90 seconds', () => {
    expect(voiceEntitled(call(), T0)).toBe(true);
    expect(voiceEntitled(null, T0)).toBe(false);
    expect(voiceEntitled(call({ mode: 'visual' }), T0)).toBe(false);
    expect(voiceEntitled(call({ last_paid_at: null }), T0)).toBe(false);
    expect(voiceEntitled(call({ last_paid_at: paidAgo(91) }), T0)).toBe(false);
  });
  it('opens nothing at the provider for an avatar-only call or without a call', async () => {
    for (const current of [null, call({ mode: 'visual' }), call({ last_paid_at: null })]) {
      const w = world(current);
      expect(await openVoice(w.deps, 'owner')).toEqual({ ok: false, error: 'not_in_call' });
      expect(w.log.created).toBe(0);
    }
  });
  it('hands out the access of a new session and records it on the call so the server can close it', async () => {
    const w = world(call());
    expect(await openVoice(w.deps, 'owner')).toEqual({ ok: true, token: 'tok', wsUrl: 'wss://voice', voice: null });
    expect(w.log.saved).toEqual(['S-NEW']);
  });
  it('replaces the previous voice of the same call instead of running two', async () => {
    const w = world(call({ voice_session: 'S-OLD' }));
    await openVoice(w.deps, 'owner');
    expect(w.log.revoked).toEqual(['S-OLD']);
  });
  it('closes a session it could not record, rather than leaving it running untracked', async () => {
    const w = world(call(), { save: false });
    expect(await openVoice(w.deps, 'owner')).toEqual({ ok: false, error: 'failed' });
    expect(w.log.revoked).toEqual(['S-NEW']);
  });
  it('gives the caller their own imported voice with the voice access, never with the subtitles access', async () => {
    expect(await openVoice(world(call(), { custom: 'MY-VOICE' }).deps, 'owner')).toMatchObject({ ok: true, voice: 'MY-VOICE' });
    expect(await openVoice(world(call(), { custom: 'MY-VOICE' }).deps, 'owner', 'captions')).toMatchObject({ ok: true, voice: null });
  });
  it('runs the subtitles beside the voice: recorded separately, and only its own previous session is replaced', async () => {
    const w = world(call({ voice_session: 'S-VOICE', caption_session: 'S-CAP' }));
    await openVoice(w.deps, 'owner', 'captions');
    expect(w.log.revoked).toEqual(['S-CAP']);
    expect(w.log.kinds).toEqual(['captions']);
  });
  it('opens nothing new when the previous session could not be revoked', async () => {
    const w = world(call({ caption_session: 'C-OLD' }));
    w.deps.revoke = async () => false;
    expect(await openVoice(w.deps, 'owner', 'captions')).toEqual({ ok: false, error: 'failed' });
    expect(w.log.created).toBe(0);
  });
  it('opens no subtitles outside a paid voice call', async () => {
    const w = world(call({ mode: 'visual' }));
    expect(await openVoice(w.deps, 'owner', 'captions')).toEqual({ ok: false, error: 'not_in_call' });
    expect(w.log.created).toBe(0);
  });
});
