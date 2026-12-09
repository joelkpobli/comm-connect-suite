import { UNPAID_LIMIT_SECONDS } from './vidu.server';
import { createPalabraSession, revokePalabraSession, type PalabraSession } from './palabra.server';

// Translated voice of a Swap Live call (server only). The voice costs the owner money for every minute it runs,
// so its access is handed out only while the caller's own call is open in the voice mode and being paid.
export type VoiceCall = { live_id: string; mode: string | null; last_paid_at: string | null; voice_session: string | null };
export type VoiceDeps = {
  now(): number;
  /** The caller's call in progress, if any. */
  call(userId: string): Promise<VoiceCall | null>;
  save(liveId: string, sessionId: string | null): Promise<boolean>;
  create(): Promise<PalabraSession>;
  revoke(sessionId: string): Promise<boolean>;
};
export type VoiceReply = { ok: true; token: string; wsUrl: string } | { ok: false; error: 'not_in_call' | 'failed' };

/** True while the call is in the voice mode and a block was paid recently enough for it to still be alive. */
export const voiceEntitled = (call: VoiceCall | null, nowMs: number): call is VoiceCall =>
  !!call && call.mode === 'voice' && !!call.last_paid_at && nowMs - Date.parse(call.last_paid_at) <= UNPAID_LIMIT_SECONDS * 1000;

export async function openVoice(d: VoiceDeps, userId: string): Promise<VoiceReply> {
  const call = await d.call(userId);
  if (!voiceEntitled(call, d.now())) return { ok: false, error: 'not_in_call' };
  if (call.voice_session) await d.revoke(call.voice_session); // one voice per call: a reconnection replaces the previous one
  const made = await d.create();
  if (!made.ok) return { ok: false, error: 'failed' };
  if (!(await d.save(call.live_id, made.id))) {
    await d.revoke(made.id); // an untracked voice could never be closed by the server
    return { ok: false, error: 'failed' };
  }
  return { ok: true, token: made.token, wsUrl: made.wsUrl };
}

type Res<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;
type Db = { from(t: 'vidu_lives'): {
  select(c: string): { eq(c: string, v: string): { is(c: string, v: null): { order(c: string, o: { ascending: boolean }): { limit(n: number): Res<VoiceCall[]> } } } };
  update(v: { voice_session: string | null }): { eq(c: string, v: string): Res<null> };
} };

export function voiceDeps(key: string, admin: unknown): VoiceDeps {
  const db = admin as Db;
  return {
    now: () => Date.now(),
    call: async (userId) => {
      const r = await db.from('vidu_lives').select('live_id, mode, last_paid_at, voice_session').eq('user_id', userId).is('ended_at', null).order('created_at', { ascending: false }).limit(1);
      if (r.error) console.error('vidu_lives voice', r.error.message);
      return r.data?.[0] ?? null;
    },
    save: async (liveId, sessionId) => { const r = await db.from('vidu_lives').update({ voice_session: sessionId }).eq('live_id', liveId); if (r.error) console.error('vidu_lives voice save', r.error.message); return !r.error; },
    create: () => createPalabraSession(key),
    revoke: (id) => revokePalabraSession(key, id),
  };
}
