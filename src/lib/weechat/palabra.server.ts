// Palabra streaming sessions (server only). The API key never leaves the server: callers receive the
// short-lived access of one session, and the session is revoked as soon as the use that paid for it ends.
const API = 'https://api.palabra.ai/session-storage';
export type PalabraSession = { ok: true; id: string; token: string; wsUrl: string } | { ok: false; error: 'provider_unreachable' | 'provider_rejected' | 'invalid_response' };

export async function createPalabraSession(key: string): Promise<PalabraSession> {
  let res: Response;
  try {
    res = await fetch(`${API}/session`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }), signal: AbortSignal.timeout(20000) });
  } catch { return { ok: false, error: 'provider_unreachable' }; }
  if (!res.ok) { console.error(`palabra session [${res.status}]`); return { ok: false, error: 'provider_rejected' }; }
  const j = (await res.json().catch(() => null)) as { data?: { publisher?: string; ws_url?: string; id?: string } } | null;
  const token = j?.data?.publisher, wsUrl = j?.data?.ws_url, id = j?.data?.id;
  if (!token || !wsUrl || !id) return { ok: false, error: 'invalid_response' };
  return { ok: true, id, token, wsUrl };
}

/** Ends a session at the provider so its access stops working; true when it is gone. */
export async function revokePalabraSession(key: string, id: string): Promise<boolean> {
  try {
    const r = await fetch(`${API}/sessions/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    return r.ok || r.status === 404;
  } catch { return false; }
}

// ---- Imported voices (voice cloning, docs.palabra.ai/docs/clone-voice-api, checked with real calls on 2026-12-09) ----
const VOICES = 'https://api.palabra.ai/saas/voice';
const auth = (key: string) => ({ Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', accept: 'application/json' });
export type ClonedVoice = { ok: true; voiceId: string; url: string; fields: Record<string, string> } | { ok: false };
export type VoiceState = 'pending' | 'ready' | 'failed' | 'missing';

/** Places left for imported voices on the provider account; null when it cannot be read. */
export async function voicePlacesLeft(key: string): Promise<number | null> {
  try {
    const r = await fetch(`${VOICES}/limits`, { headers: auth(key), signal: AbortSignal.timeout(15000) });
    const j = (await r.json().catch(() => null)) as { data?: { remaining?: unknown } } | null;
    return r.ok && typeof j?.data?.remaining === 'number' ? j.data.remaining : null;
  } catch { return null; }
}

/** Declares a voice and returns where its single audio sample must be uploaded; the sample itself never passes through Weechat. */
export async function cloneVoice(key: string, v: { name: string; filename: string; mime: string; lang: string }): Promise<ClonedVoice> {
  try {
    const body = { data: { name: v.name, description: 'Weechat', labels: { gender: null, age_group: null, mood: null }, samples: [{ filename: v.filename, mime_type: v.mime, display_name: v.name, denoise: true, speech_normalization: true, lang_code: v.lang }] } };
    const r = await fetch(`${VOICES}/clone`, { method: 'POST', headers: auth(key), body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    if (!r.ok) { console.error(`palabra clone [${r.status}]`); return { ok: false }; }
    const j = (await r.json().catch(() => null)) as { data?: { voice_id?: unknown; samples?: { url?: unknown; form_data?: unknown }[] } } | null;
    const voiceId = j?.data?.voice_id, s = j?.data?.samples?.[0];
    if (typeof voiceId !== 'string' || typeof s?.url !== 'string' || !s.form_data || typeof s.form_data !== 'object') return { ok: false };
    const fields: Record<string, string> = {};
    for (const [k, val] of Object.entries(s.form_data as Record<string, unknown>)) if (typeof val === 'string') fields[k] = val;
    return { ok: true, voiceId, url: s.url, fields };
  } catch { return { ok: false }; }
}

/** Processing state of a voice; null when the provider could not be asked. */
export async function voiceState(key: string, id: string): Promise<VoiceState | null> {
  try {
    const r = await fetch(`${VOICES}/m/${encodeURIComponent(id)}`, { headers: auth(key), signal: AbortSignal.timeout(15000) });
    if (r.status === 404) return 'missing';
    const j = (await r.json().catch(() => null)) as { data?: { processing_status?: unknown } } | null;
    const s = j?.data?.processing_status;
    if (!r.ok || typeof s !== 'string') return null;
    return s === 'ready' ? 'ready' : s === 'failed' ? 'failed' : 'pending';
  } catch { return null; }
}

/** Deletes a voice at the provider, which frees its place; true when it is gone. */
export async function deleteVoice(key: string, id: string): Promise<boolean> {
  try {
    const r = await fetch(`${VOICES}/m/${encodeURIComponent(id)}`, { method: 'DELETE', headers: auth(key), signal: AbortSignal.timeout(15000) });
    return r.ok || r.status === 404;
  } catch { return false; }
}
