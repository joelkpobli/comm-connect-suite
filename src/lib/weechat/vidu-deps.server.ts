import { createOnAccounts } from './vidu-accounts.server';
import { createLive, hangupLive, liveState, type LiveDeps, type LivePatch, type LiveRow } from './vidu.server';
import type { SwapMode } from './usage-meter';

// Wires the call tracking to the provider and to the server-only table. Kept apart so the rules stay testable.
type Res<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;
type Query = Res<LiveRow[]> & { eq(c: string, v: string): Query; is(c: string, v: null): Query };
type Admin = {
  from(t: 'vidu_lives'): {
    select(c: string): Query;
    insert(v: Record<string, unknown>): Res<null>;
    update(v: LivePatch): { eq(c: string, v: string): Res<null> };
  };
  rpc(n: string, a: Record<string, unknown>): Res<unknown>;
};

export function liveDeps(keys: string[], admin: unknown, voiceKey = process.env['PALABRA_API_KEY']): LiveDeps {
  const db = admin as Admin;
  // Each call stays with the account that opened it: its state and its bill exist only there.
  const accounts = new Map<string, number>();
  const keyOf = (liveId: string) => keys[(accounts.get(liveId) ?? 1) - 1] ?? '';
  const rows = async (q: Query) => {
    const r = await q;
    if (r.error) console.error('vidu_lives', r.error.message);
    for (const row of r.data ?? []) accounts.set(row.live_id, row.account ?? 1);
    return r.data ?? [];
  };
  return {
    now: () => Date.now(),
    newConnId: () => `wc-${crypto.randomUUID()}`,
    create: async (image, connId, scene, outfit, resolution, background) => {
      const out = await createOnAccounts(keys, (key) => createLive(key, image, connId, scene, outfit, resolution, background));
      if (out.result.ok) accounts.set(out.result.live.liveId, out.account);
      if (out.account > 1) console.warn('vidu account in use', out.account);
      return out.result;
    },
    state: (liveId) => liveState(keyOf(liveId), liveId),
    hangup: hangupLive,
    revokeVoice: async (id) => { if (!voiceKey) return false; const { revokePalabraSession } = await import('./palabra.server'); return revokePalabraSession(voiceKey, id); },
    open: (userId) => { const q = db.from('vidu_lives').select('*').is('settled_at', null); return rows(userId ? q.eq('user_id', userId) : q); },
    unpaid: (userId) => rows(db.from('vidu_lives').select('*').eq('user_id', userId).eq('close_reason', 'unpaid')),
    insert: async (userId, sessionId, live, mode) => {
      const r = await db.from('vidu_lives').insert({ live_id: live.liveId, user_id: userId, session_id: sessionId, conn_id: live.connId, client_secret: live.clientSecret, mode, account: accounts.get(live.liveId) ?? 1 });
      if (r.error) console.error('vidu_lives insert', r.error.message);
      return !r.error;
    },
    update: async (liveId, patch) => { const r = await db.from('vidu_lives').update(patch).eq('live_id', liveId); if (r.error) console.error('vidu_lives update', r.error.message); },
    debit: async (userId, points, reference) => {
      if (points <= 0) return 'ok';
      const r = await db.rpc('post_credit_operation', { p_user_id: userId, p_amount: -points, p_kind: 'usage', p_reason: 'Swap Live — secondes de direct non réglées', p_reference: reference });
      if (!r.error) return 'ok';
      if (/insufficient/i.test(r.error.message)) return 'insufficient';
      console.error('vidu settle', r.error.message);
      return 'failed';
    },
  };
}

type ModeQuery = { from(t: 'vidu_lives'): { select(c: string): { eq(c: string, v: string): { is(c: string, v: null): { order(c: string, o: { ascending: boolean }): { limit(n: number): PromiseLike<{ data: { mode?: string | null }[] | null; error: { message: string } | null }> } } } } } };
/** Mode of the caller's call in progress, as recorded when it was opened; anything else counts as the avatar-only mode. */
export async function openMode(admin: unknown, userId: string): Promise<SwapMode> {
  try {
    const r = await (admin as ModeQuery).from('vidu_lives').select('mode').eq('user_id', userId).is('ended_at', null).order('created_at', { ascending: false }).limit(1);
    if (r.error) console.error('vidu_lives mode', r.error.message);
    return r.data?.[0]?.mode === 'voice' ? 'voice' : 'visual';
  } catch { return 'visual'; }
}
