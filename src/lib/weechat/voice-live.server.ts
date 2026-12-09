import { UNPAID_LIMIT_SECONDS } from './vidu.server';
import { createPalabraSession, revokePalabraSession, type PalabraSession } from './palabra.server';

// Translated voice of a Swap Live call (server only). The voice costs the owner money for every minute it runs,
// so its access is handed out only while the caller's own call is open in the voice mode and being paid.
export type VoiceCall = { live_id: string; mode: string | null; last_paid_at: string | null; voice_session: string | null; caption_session?: string | null };
// A voice call runs up to two sessions: the user's translated voice, and the subtitles of what the other person says.
export type VoiceKind = 'voice' | 'captions';
const COLUMN = { voice: 'voice_session', captions: 'caption_session' } as const;
export type VoiceDeps = {
  now(): number;
  /** The caller's call in progress, if any. */
  call(userId: string): Promise<VoiceCall | null>;
  save(liveId: string, kind: VoiceKind, sessionId: string | null, previous: string | null): Promise<boolean>;
  /** The caller's own imported voice, if ready. */
  customVoice(userId: string): Promise<string | null>;
  create(): Promise<PalabraSession>;
  revoke(sessionId: string): Promise<boolean>;
};
export type VoiceReply = { ok: true; token: string; wsUrl: string; voice: string | null } | { ok: false; error: 'not_in_call' | 'failed' };

/** True while the call is in the voice mode and a block was paid recently enough for it to still be alive. */
export const voiceEntitled = (call: VoiceCall | null, nowMs: number): call is VoiceCall =>
  !!call && call.mode === 'voice' && !!call.last_paid_at && nowMs - Date.parse(call.last_paid_at) <= UNPAID_LIMIT_SECONDS * 1000;

export async function openVoice(d: VoiceDeps, userId: string, kind: VoiceKind = 'voice'): Promise<VoiceReply> {
  const call = await d.call(userId);
  if (!voiceEntitled(call, d.now())) return { ok: false, error: 'not_in_call' };
  const previous = call[COLUMN[kind]];
  if (previous && !(await d.revoke(previous))) return { ok: false, error: 'failed' }; // one session of each kind per call: a reconnection replaces the previous one
  const made = await d.create();
  if (!made.ok) return { ok: false, error: 'failed' };
  if (!(await d.save(call.live_id, kind, made.id, previous ?? null))) {
    await d.revoke(made.id); // an untracked voice could never be closed by the server
    return { ok: false, error: 'failed' };
  }
  return { ok: true, token: made.token, wsUrl: made.wsUrl, voice: kind === 'voice' ? await d.customVoice(userId) : null };
}

type Res<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;
type SaveQuery = { eq(c: string, v: string): SaveQuery; is(c: string, v: null): SaveQuery; select(c: string): Res<{ live_id: string }[]> };
type Db = { from(t: 'vidu_lives'): {
  select(c: string): { eq(c: string, v: string): { is(c: string, v: null): { order(c: string, o: { ascending: boolean }): { limit(n: number): Res<VoiceCall[]> } } } };
  update(v: Record<string, string | null>): SaveQuery;
} };

export function voiceDeps(key: string, admin: unknown): VoiceDeps {
  const db = admin as Db;
  return {
    now: () => Date.now(),
    call: async (userId) => {
      const r = await db.from('vidu_lives').select('live_id, mode, last_paid_at, voice_session, caption_session').eq('user_id', userId).is('ended_at', null).order('created_at', { ascending: false }).limit(1);
      if (r.error) console.error('vidu_lives voice', r.error.message);
      return r.data?.[0] ?? null;
    },
    save: async (liveId, kind, sessionId, previous) => {
      let q = db.from('vidu_lives').update({ [COLUMN[kind]]: sessionId }).eq('live_id', liveId).is('ended_at', null);
      q = previous ? q.eq(COLUMN[kind], previous) : q.is(COLUMN[kind], null);
      const r = await q.select('live_id');
      if (r.error) console.error('vidu_lives voice save', r.error.message);
      return !r.error && (r.data?.length ?? 0) === 1;
    },
    create: () => createPalabraSession(key),
    revoke: (id) => revokePalabraSession(key, id),
    customVoice: async (userId) => { const { useVoice } = await import('./voice-clone.server'); return useVoice(admin, userId, new Date().toISOString()); },
  };
}
