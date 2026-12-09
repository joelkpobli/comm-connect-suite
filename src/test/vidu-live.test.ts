import { describe, expect, it } from 'vitest';
import { closeLive, owedPoints, readCreate, startLive, sweepLives, unpaidTooLong, type Debit, type LiveDeps, type LiveRow, type LiveState, type LiveTicket } from '@/lib/weechat/vidu.server';

const required = (r: LiveRow | undefined) => { if (!r) throw new Error('missing test row'); return r; };
const T0 = Date.parse('2026-12-09T12:00:00Z');
const ticket = (id: string): LiveTicket => ({ liveId: id, connId: 'c', clientSecret: 's', renderUid: 'r', rtc: { appId: 'a', channelId: 'ch', userId: 'u', token: 't', expiresAt: 1 } });
const row = (p: Partial<LiveRow> = {}): LiveRow => ({ live_id: 'L1', user_id: 'owner', session_id: 'sid', conn_id: 'c', client_secret: 's', created_at: new Date(T0).toISOString(), last_paid_at: null, paid_seconds: 0, ended_at: null, close_reason: null, billed_seconds: null, settled_at: null, ...p });

function world(rows: LiveRow[], states: Record<string, LiveState>, debit: Debit = 'ok') {
  const log = { hangups: [] as string[], debits: [] as { points: number; reference: string }[], created: 0, revoked: [] as string[] };
  let now = T0;
  const deps: LiveDeps = {
    now: () => now, newConnId: () => 'c',
    create: async () => { log.created += 1; return { ok: true, live: ticket('NEW') }; },
    state: async (id) => states[id] ?? null,
    hangup: async (id) => { log.hangups.push(id); const s = states[id]; if (s) s.status = 'ended'; return true; },
    open: async (u) => rows.filter(r => !r.settled_at && (!u || r.user_id === u)),
    unpaid: async (u) => rows.filter(r => r.user_id === u && r.close_reason === 'unpaid'),
    insert: async (userId, sessionId, live) => { rows.push(row({ live_id: live.liveId, user_id: userId, session_id: sessionId })); return true; },
    update: async (id, patch) => { Object.assign(rows.find(r => r.live_id === id) ?? {}, patch); },
    revokeVoice: async (id) => { log.revoked.push(id); return true; },
    debit: async (_u, points, reference) => { if (debit === 'ok') log.debits.push({ points, reference }); return debit; },
  };
  return { deps, log, rows, at: (seconds: number) => { now = T0 + seconds * 1000; } };
}

describe('Swap Live call tracking', () => {
  it('charges 2 points per second billed by the provider beyond what was paid, after a 45-second start-up allowance', () => {
    expect(owedPoints(60, 30)).toBe(0);
    expect(owedPoints(75, 30)).toBe(0);
    expect(owedPoints(175, 30)).toBe(200);
    expect(owedPoints(175, 30, 'voice')).toBe(500);
  });
  it('treats an open call as abandoned after 90 seconds without a paid block', () => {
    const r = row({ last_paid_at: new Date(T0).toISOString() });
    expect(unpaidTooLong(r, T0 + 90_000)).toBe(false);
    expect(unpaidTooLong(r, T0 + 91_000)).toBe(true);
  });
  it('never hands out a session whose credentials are incomplete, and reports a full line as busy', () => {
    expect(readCreate(200, { live: { id: '1' }, client_secret: 's', render_uid: 'r', rtc: { token: 't', user_id: 'u' } }, 'c').ok).toBe(true);
    expect(readCreate(200, { live: { id: '1' }, render_uid: 'r', rtc: { token: 't', user_id: 'u' } }, 'c')).toEqual({ ok: false, error: 'failed' });
    expect(readCreate(429, {}, 'c')).toEqual({ ok: false, error: 'busy' });
    expect(readCreate(400, { reason: 'CreditInsufficient' }, 'c')).toEqual({ ok: false, error: 'provider_balance' });
  });
  it('ends a call that stopped paying and leaves a paying call alone', async () => {
    const w = world([row({ live_id: 'idle' }), row({ live_id: 'paying', last_paid_at: new Date(T0 + 95_000).toISOString(), paid_seconds: 90 })],
      { idle: { status: 'on_live', billedSeconds: 30, closeReason: '' }, paying: { status: 'on_live', billedSeconds: 100, closeReason: '' } });
    w.at(100);
    expect(await sweepLives(w.deps)).toEqual({ checked: 2, closed: 1 });
    expect(w.log.hangups).toEqual(['idle']);
    expect(w.rows[0]).toMatchObject({ billed_seconds: 30, client_secret: null });
    expect(w.rows[0]?.settled_at).not.toBeNull();
    expect(w.rows[1]?.settled_at).toBeNull();
  });
  it('closes the translated voice with the call and settles its unpaid seconds at 5 points per second', async () => {
    const w = world([row({ paid_seconds: 10, mode: 'voice', voice_session: 'V1' })], { L1: { status: 'ended', billedSeconds: 155, closeReason: 'timeout' } });
    expect(await closeLive(w.deps, required(w.rows[0]))).toBe('settled');
    expect(w.log.revoked).toEqual(['V1']);
    expect(w.rows[0]?.voice_session).toBeNull();
    expect(w.log.debits).toEqual([{ points: 500, reference: 'vidu:settle:L1' }]);
  });
  it('closes the subtitles of the other person with the call too', async () => {
    const w = world([row({ paid_seconds: 10, mode: 'voice', voice_session: 'V1', caption_session: 'C1' })], { L1: { status: 'ended', billedSeconds: 10, closeReason: 'user_hangup' } });
    await closeLive(w.deps, required(w.rows[0]));
    expect(w.log.revoked).toEqual(['V1', 'C1']);
    expect(w.rows[0]?.caption_session).toBeNull();
  });
  it('keeps a closed call unsettled when its subtitles could not be revoked, so the sweep retries them', async () => {
    const w = world([row({ caption_session: 'C1' })], { L1: { status: 'ended', billedSeconds: 0, closeReason: 'user_hangup' } });
    w.deps.revokeVoice = async () => false;
    const r = w.rows[0];
    if (!r) throw new Error('missing test row');
    expect(await closeLive(w.deps, r)).toBe('pending');
    expect(r.settled_at).toBeNull();
    expect(r.caption_session).toBe('C1');
    w.deps.revokeVoice = async () => true;
    expect(await closeLive(w.deps, r)).toBe('settled');
    expect(r.caption_session).toBeNull();
  });
  it('debits the unpaid seconds once, under a reference tied to the call', async () => {
    const w = world([row({ paid_seconds: 10 })], { L1: { status: 'ended', billedSeconds: 155, closeReason: 'timeout' } });
    expect(await closeLive(w.deps, required(w.rows[0]))).toBe('settled');
    expect(w.log.debits).toEqual([{ points: 200, reference: 'vidu:settle:L1' }]);
    expect(w.log.hangups).toEqual([]);
  });
  it('keeps the call open for another try when the provider has not confirmed the end', async () => {
    const w = world([row()], {});
    expect(await closeLive(w.deps, required(w.rows[0]))).toBe('pending');
    expect(w.rows[0]).toMatchObject({ client_secret: 's', settled_at: null });
  });
  it('refuses a new call while seconds of an earlier call are still owed', async () => {
    const w = world([row({ paid_seconds: 0 })], { L1: { status: 'ended', billedSeconds: 300, closeReason: 'timeout' } }, 'insufficient');
    expect(await startLive(w.deps, 'owner', 'sid2', 'img')).toEqual({ status: 'refused', error: 'insufficient' });
    expect(w.log.created).toBe(0);
    expect(w.rows[0]?.close_reason).toBe('unpaid');
  });
  it('ends the previous call of the same account before opening a new one', async () => {
    const w = world([row({ paid_seconds: 60 })], { L1: { status: 'on_live', billedSeconds: 70, closeReason: '' } });
    const r = await startLive(w.deps, 'owner', 'sid2', 'img');
    expect(r.status).toBe('ready');
    expect(w.log.hangups).toEqual(['L1']);
    expect(w.rows.map(x => x.live_id)).toEqual(['L1', 'NEW']);
  });
});
