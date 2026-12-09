import { cloneVoice, deleteVoice, voicePlacesLeft, voiceState, type ClonedVoice, type VoiceState } from './palabra.server';

// Imported voice of an account (server only). The provider account holds a small, fixed number of voices for
// everyone, so each account keeps one voice at most and a place is taken back from the voice left unused the longest.
export const VOICE_IDLE_DAYS = 7; // a voice used more recently than this is never taken back
export const PENDING_MINUTES = 15; // a declared voice whose sample never arrived is dropped after this
export const SAMPLE_TYPES = { wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/x-m4a', flac: 'audio/flac' } as const;
export type SampleType = keyof typeof SAMPLE_TYPES;
// Languages the provider accepts for a sample that Weechat also offers in calls.
export const SAMPLE_LANGS = ['ar', 'bg', 'cs', 'cy', 'da', 'de', 'el', 'en', 'es', 'fi', 'fil', 'fr', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sv', 'ta', 'tr', 'uk', 'vi', 'zh'] as const;

export type VoiceRow = { user_id: string; voice_id: string; status: 'pending' | 'ready'; created_at: string; last_used_at: string };
export type CloneDeps = {
  now(): number;
  own(userId: string): Promise<VoiceRow | null>;
  /** The voice left unused the longest, all accounts together. */
  oldest(): Promise<VoiceRow | null>;
  save(userId: string, voiceId: string): Promise<boolean>;
  ready(userId: string): Promise<void>;
  drop(userId: string): Promise<void>;
  placesLeft(): Promise<number | null>;
  clone(v: { name: string; filename: string; mime: string; lang: string }): Promise<ClonedVoice>;
  state(voiceId: string): Promise<VoiceState | null>;
  remove(voiceId: string): Promise<boolean>;
};
export type ImportReply = { ok: true; upload: { url: string; fields: Record<string, string> } } | { ok: false; error: 'full' | 'failed' };
export type VoiceStatus = 'none' | 'pending' | 'ready' | 'rejected';

/** Declares the caller's new voice (replacing their previous one) and says where the app must upload the sample. */
export async function importVoice(d: CloneDeps, userId: string, sample: { type: SampleType; lang: string }): Promise<ImportReply> {
  const mine = await d.own(userId);
  if (mine) {
    if (!(await d.remove(mine.voice_id))) return { ok: false, error: 'failed' };
    await d.drop(userId);
  }
  const left = await d.placesLeft();
  if (left === null) return { ok: false, error: 'failed' };
  if (left <= 0) {
    const old = await d.oldest();
    if (!old || d.now() - Date.parse(old.last_used_at) < VOICE_IDLE_DAYS * 86_400_000) return { ok: false, error: 'full' };
    if (!(await d.remove(old.voice_id))) return { ok: false, error: 'failed' };
    await d.drop(old.user_id);
  }
  const made = await d.clone({ name: `Weechat ${userId.slice(0, 8)}`, filename: `voice.${sample.type}`, mime: SAMPLE_TYPES[sample.type], lang: sample.lang });
  if (!made.ok) return { ok: false, error: 'failed' };
  if (!(await d.save(userId, made.voiceId))) {
    await d.remove(made.voiceId); // an untracked voice would hold a place for ever
    return { ok: false, error: 'failed' };
  }
  return { ok: true, upload: { url: made.url, fields: made.fields } };
}

/** Where the caller's voice stands; a voice the provider refused, lost or never received is removed and its place freed. */
export async function voiceStatus(d: CloneDeps, userId: string): Promise<VoiceStatus> {
  const row = await d.own(userId);
  if (!row) return 'none';
  if (row.status === 'ready') return 'ready';
  const s = await d.state(row.voice_id);
  if (s === 'ready') { await d.ready(userId); return 'ready'; }
  if (s === 'failed' || s === 'missing' || d.now() - Date.parse(row.created_at) > PENDING_MINUTES * 60_000) {
    if (s === 'missing' || (await d.remove(row.voice_id))) await d.drop(userId);
    return 'rejected';
  }
  return 'pending';
}

export async function removeVoice(d: CloneDeps, userId: string): Promise<boolean> {
  const row = await d.own(userId);
  if (!row) return true;
  if (!(await d.remove(row.voice_id))) return false;
  await d.drop(userId);
  return true;
}

type Res<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;
type Db = { from(t: 'user_voices'): {
  select(c: string): { eq(c: string, v: string): { limit(n: number): Res<VoiceRow[]> }; order(c: string, o: { ascending: boolean }): { limit(n: number): Res<VoiceRow[]> } };
  insert(v: Record<string, unknown>): Res<null>;
  update(v: Record<string, unknown>): { eq(c: string, v: string): Res<null> };
  delete(): { eq(c: string, v: string): Res<null> };
} };

export function cloneDeps(key: string, admin: unknown): CloneDeps {
  const db = admin as Db;
  const fail = (what: string, e: { message: string } | null) => { if (e) console.error(`user_voices ${what}`, e.message); return !e; };
  return {
    now: () => Date.now(),
    own: async (userId) => { const r = await db.from('user_voices').select('*').eq('user_id', userId).limit(1); fail('own', r.error); return r.data?.[0] ?? null; },
    oldest: async () => { const r = await db.from('user_voices').select('*').order('last_used_at', { ascending: true }).limit(1); fail('oldest', r.error); return r.data?.[0] ?? null; },
    save: async (userId, voiceId) => fail('save', (await db.from('user_voices').insert({ user_id: userId, voice_id: voiceId })).error),
    ready: async (userId) => { fail('ready', (await db.from('user_voices').update({ status: 'ready' }).eq('user_id', userId)).error); },
    drop: async (userId) => { fail('drop', (await db.from('user_voices').delete().eq('user_id', userId)).error); },
    placesLeft: () => voicePlacesLeft(key),
    clone: (v) => cloneVoice(key, v),
    state: (id) => voiceState(key, id),
    remove: (id) => deleteVoice(key, id),
  };
}

type UseDb = { from(t: 'user_voices'): { update(v: Record<string, unknown>): { eq(c: string, v: string): { eq(c: string, v: string): { select(c: string): Res<{ voice_id: string }[]> } } } } };
/** The caller's ready voice, marked as used now so that it keeps its place; null when they have none. */
export async function useVoice(admin: unknown, userId: string, nowIso: string): Promise<string | null> {
  try {
    const r = await (admin as UseDb).from('user_voices').update({ last_used_at: nowIso }).eq('user_id', userId).eq('status', 'ready').select('voice_id');
    if (r.error) console.error('user_voices use', r.error.message);
    return r.data?.[0]?.voice_id ?? null;
  } catch { return null; }
}
