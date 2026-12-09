import { describe, expect, it } from 'vitest';
import { importVoice, removeVoice, voiceStatus, type CloneDeps, type VoiceRow } from '@/lib/weechat/voice-clone.server';

const T0 = Date.parse('2026-12-09T12:00:00Z');
const daysAgo = (d: number) => new Date(T0 - d * 86_400_000).toISOString();
const minutesAgo = (m: number) => new Date(T0 - m * 60_000).toISOString();
const row = (user: string, over: Partial<VoiceRow> = {}): VoiceRow => ({ user_id: user, voice_id: `V-${user}`, status: 'ready', created_at: daysAgo(30), last_used_at: daysAgo(1), ...over });

function world(rows: VoiceRow[], opts: { left?: number | null; state?: 'pending' | 'ready' | 'failed' | 'missing' | null; clone?: boolean; save?: boolean; remove?: boolean } = {}) {
  const removed: string[] = [];
  let left = opts.left === undefined ? 5 : opts.left;
  const deps: CloneDeps = {
    now: () => T0,
    own: async (u) => rows.find((r) => r.user_id === u) ?? null,
    oldest: async () => [...rows].sort((a, b) => a.last_used_at.localeCompare(b.last_used_at))[0] ?? null,
    save: async (u, v) => { if (opts.save === false) return false; rows.push(row(u, { voice_id: v, status: 'pending', created_at: new Date(T0).toISOString() })); return true; },
    ready: async (u) => { const r = rows.find((x) => x.user_id === u); if (r) r.status = 'ready'; },
    drop: async (u) => { const i = rows.findIndex((x) => x.user_id === u); if (i >= 0) rows.splice(i, 1); },
    placesLeft: async () => left,
    clone: async () => (opts.clone === false ? { ok: false } : { ok: true, voiceId: 'V-NEW', url: 'https://upload', fields: { key: 'k' } }),
    state: async () => opts.state ?? 'pending',
    remove: async (v) => { if (opts.remove === false) return false; removed.push(v); if (left !== null) left += 1; return true; },
  };
  return { deps, rows, removed };
}
const sample = { type: 'wav', lang: 'fr' } as const;

describe('imported voice of an account', () => {
  it('declares the voice and tells the app where to upload the sample', async () => {
    const w = world([]);
    expect(await importVoice(w.deps, 'ann', sample)).toEqual({ ok: true, upload: { url: 'https://upload', fields: { key: 'k' } } });
    expect(w.rows).toMatchObject([{ user_id: 'ann', voice_id: 'V-NEW', status: 'pending' }]);
  });
  it('keeps one voice per account: a new import deletes the previous one first', async () => {
    const w = world([row('ann')]);
    await importVoice(w.deps, 'ann', sample);
    expect(w.removed).toEqual(['V-ann']);
    expect(w.rows.map((r) => r.voice_id)).toEqual(['V-NEW']);
  });
  it('when every place is taken, frees the voice unused the longest if it has been idle for 7 days or more', async () => {
    const w = world([row('bob', { last_used_at: daysAgo(2) }), row('cid', { last_used_at: daysAgo(7) })], { left: 0 });
    expect((await importVoice(w.deps, 'ann', sample)).ok).toBe(true);
    expect(w.removed).toEqual(['V-cid']);
    expect(w.rows.map((r) => r.user_id).sort()).toEqual(['ann', 'bob']);
  });
  it('refuses the import when every place is taken by a voice used in the last 7 days, and removes nothing', async () => {
    const w = world([row('bob', { last_used_at: daysAgo(6.9) })], { left: 0 });
    expect(await importVoice(w.deps, 'ann', sample)).toEqual({ ok: false, error: 'full' });
    expect(w.removed).toEqual([]);
    expect(w.rows).toHaveLength(1);
  });
  it('deletes a voice it could not record, so that it does not hold a place for ever', async () => {
    const w = world([], { save: false });
    expect(await importVoice(w.deps, 'ann', sample)).toEqual({ ok: false, error: 'failed' });
    expect(w.removed).toEqual(['V-NEW']);
  });
  it('declares nothing when the places cannot be read', async () => {
    expect(await importVoice(world([], { left: null }).deps, 'ann', sample)).toEqual({ ok: false, error: 'failed' });
  });
  it('reports the voice as ready once the provider has finished it', async () => {
    const w = world([row('ann', { status: 'pending', created_at: minutesAgo(1) })], { state: 'ready' });
    expect(await voiceStatus(w.deps, 'ann')).toBe('ready');
    expect(w.rows[0]?.status).toBe('ready');
  });
  it('removes a refused sample and frees its place', async () => {
    const w = world([row('ann', { status: 'pending', created_at: minutesAgo(1) })], { state: 'failed' });
    expect(await voiceStatus(w.deps, 'ann')).toBe('rejected');
    expect(w.removed).toEqual(['V-ann']);
    expect(w.rows).toEqual([]);
  });
  it('removes a voice whose sample never arrived after 15 minutes, not before', async () => {
    expect(await voiceStatus(world([row('ann', { status: 'pending', created_at: minutesAgo(14) })]).deps, 'ann')).toBe('pending');
    const w = world([row('ann', { status: 'pending', created_at: minutesAgo(16) })]);
    expect(await voiceStatus(w.deps, 'ann')).toBe('rejected');
    expect(w.rows).toEqual([]);
  });
  it('keeps the voice on record when the provider could not delete it', async () => {
    const w = world([row('ann')], { remove: false });
    expect(await removeVoice(w.deps, 'ann')).toBe(false);
    expect(w.rows).toHaveLength(1);
  });
});
