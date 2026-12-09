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
