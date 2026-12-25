import { swapRate, type SwapMode } from './usage-meter';

// Swap Live through the Vidu real-time editing API (server only). The API key never leaves the server:
// the Windows app only receives the short-lived credentials of its own call.
// The provider bills every second from the moment the call is connected until it is hung up, so every
// open call is tracked and one that stops paying is ended here, never left to the app alone.
const API = 'https://api.vidu.com';
export const UNPAID_LIMIT_SECONDS = 90; // an open call without a paid block for this long is ended
export const GRACE_SECONDS = 45; // provider bills from connection, users pay from the first avatar picture
export const GIVE_UP_SECONDS = 6 * 3600;

export type LiveTicket = {
  liveId: string; connId: string; clientSecret: string; renderUid: string;
  rtc: { appId: string; channelId: string; userId: string; token: string; expiresAt: number };
};
export type CreateError = 'busy' | 'avatar' | 'provider_balance' | 'failed';
export type CreateResult = { ok: true; live: LiveTicket } | { ok: false; error: CreateError };
export type LiveState = { status: string; billedSeconds: number; closeReason: string };

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

/** Reads the provider's answer to a session request; anything incomplete is a failure, never a half-usable call. */
export function readCreate(status: number, body: unknown, connId: string): CreateResult {
  const b = rec(body);
  if (status === 429) return { ok: false, error: 'busy' };
  if (status < 200 || status >= 300) {
    const text = `${str(b['reason'])} ${str(b['message'])}`.toLowerCase();
    if (text.includes('credit')) return { ok: false, error: 'provider_balance' };
    if (text.includes('image')) return { ok: false, error: 'avatar' };
    return { ok: false, error: 'failed' };
  }
  const live = rec(b['live']), rtc = rec(b['rtc']);
  const t: LiveTicket = {
    liveId: str(live['id']), connId, clientSecret: str(b['client_secret']), renderUid: str(b['render_uid']),
    rtc: { appId: str(rtc['app_id']), channelId: str(rtc['channel_id']), userId: str(rtc['user_id']), token: str(rtc['token']), expiresAt: Number(rtc['token_expire_at']) || 0 },
  };
  const complete = t.liveId && t.clientSecret && t.renderUid && t.rtc.token && t.rtc.userId;
  return complete ? { ok: true, live: t } : { ok: false, error: 'failed' };
}

/** What stays behind the avatar, chosen in the Windows app before the call: the avatar photo's own setting, or the caller's real room. */
export type SwapScene = 'avatar' | 'room' | 'library';
export type LiveResolution = '720p' | '1080p';
// A call must look filmed, not generated: ask for the character's own details and the caller's own rhythm.
const FAITHFUL = 'Keep it photorealistic like a real camera: the character\'s exact face, hairline and hairstyle with individual hair strands, and natural skin texture with pores and small imperfections, with no beautification, smoothing or retouching. Keep movements smooth and natural, including blinking and lip movements, and keep the same identity from start to end.';
const PERSON = `Replace the entire person in the live video with the character in the reference image, including face, body, hair and clothing. Follow the original person's movements, gestures and facial expressions. ${FAITHFUL}`;
// With an outfit picture the provider receives two references: the avatar first, the garment second.
const DRESSED = 'Replace the entire person in the live video with the character in the first reference image, including face, body and hair. Dress the character in the clothing shown in the second reference image instead of the character\'s own clothing; take only the clothing from the second image, never its face, body or background. Follow the original person\'s movements, gestures and facial expressions.';
const DRESSED_FAITHFUL = `${DRESSED} ${FAITHFUL}`;
export const scenePrompt = (scene: SwapScene, outfit = false) => {
  if (scene === 'library') return `${PERSON.replace('reference image', 'first reference image')} Replace the entire live video background with the setting in the second reference image. Use the second image only for the background, never its people or clothing. Keep the character centered, with natural proportions and camera framing.`;
  const first = outfit ? 'first reference image' : 'reference image';
  return scene === 'room'
    ? `${outfit ? DRESSED_FAITHFUL : PERSON} Preserve the live video background and camera framing.`
    : `${outfit ? DRESSED_FAITHFUL : PERSON} Replace the live video background with the setting shown behind the character in the ${first}, and keep the camera framing.`;
};

/** `outfit`: optional garment picture (data URI) the avatar wears for this call; it costs nothing more, the provider bills per second only. */
export async function createLive(key: string, image: string, connId: string, scene: SwapScene = 'avatar', outfit?: string, resolution: LiveResolution = '720p', background?: string): Promise<CreateResult> {
  // S3 accepts at most two references. Never silently omit the garment or background.
  if ((background && outfit) || (scene === 'library' && !background) || (background && scene !== 'library')) return { ok: false, error: 'failed' };
  try {
    const r = await fetch(`${API}/live/v1/streams`, {
      method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' },
      // S3 rejects S2's image_url/editing_type fields. The avatar already arrives as a Base64 data URI.
      body: JSON.stringify({
        model: 'vidu-s3',
        prompt: scenePrompt(scene, Boolean(outfit)),
        images: background ? [image, background] : outfit ? [image, outfit] : [image], enhance: true, resolution, moderation: 'lenient',
      }), signal: AbortSignal.timeout(30000),
    });
    const body: unknown = await r.json().catch(() => null);
    const out = readCreate(r.status, body, connId);
    if (!out.ok) console.error('vidu create', r.status, out.error, str(rec(body)['reason']));
    return out;
  } catch { return { ok: false, error: 'failed' }; }
}

export async function liveState(key: string, liveId: string): Promise<LiveState | null> {
  try {
    const r = await fetch(`${API}/live/v1/lives/${encodeURIComponent(liveId)}`, { headers: { Authorization: key }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const live = rec(rec(await r.json().catch(() => null))['live']);
    const status = str(live['status']);
    return status ? { status, billedSeconds: Number(live['billed_seconds']) || 0, closeReason: str(live['close_reason']) } : null;
  } catch { return null; }
}

/** Ends a call from the server over the control channel, with the call's own short-lived credential. */
export function hangupLive(liveId: string, connId: string, clientSecret: string): Promise<boolean> {
  return new Promise((resolve) => {
    let sent = false, done = false;
    const finish = (ok: boolean) => { if (!done) { done = true; clearTimeout(timer); try { ws.close(); } catch { /* already closed */ } resolve(ok); } };
    const q = new URLSearchParams({ live_id: liveId, conn_id: connId, client_secret: clientSecret });
    let ws: WebSocket;
    try { ws = new WebSocket(`wss://api.vidu.com/live/ws/live/connect?${q}`); } catch { resolve(false); return; }
    const timer = setTimeout(() => finish(sent), 8000);
    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({ type: 5, live_id: liveId, conn_id: connId, seq_id: 9001, payload: { hangup: { hangup_reason: 'user_hangup' } } }));
      sent = true;
    });
    ws.addEventListener('close', () => finish(sent));
    ws.addEventListener('error', () => finish(sent));
  });
}

// ---- Call tracking -------------------------------------------------------------------------------------
export type LiveRow = {
  live_id: string; user_id: string; session_id: string; conn_id: string; client_secret: string | null;
  created_at: string; last_paid_at: string | null; paid_seconds: number; ended_at: string | null;
  close_reason: string | null; billed_seconds: number | null; settled_at: string | null;
  /** Fixed when the call opens; rows written before the voice mode existed have none and count as visual. */
  mode?: SwapMode | null;
  /** Translated-voice session opened for this call, closed with it. */
  voice_session?: string | null;
  /** Subtitles session (what the other person says) opened for this call, closed with it. */
  caption_session?: string | null;
  /** Which provider account (1, 2 or 3) opened the call: its bill and its state are read there. */
  account?: number | null;
};
export type LivePatch = Partial<Pick<LiveRow, 'client_secret' | 'ended_at' | 'close_reason' | 'billed_seconds' | 'settled_at' | 'voice_session' | 'caption_session'>>;
export type Debit = 'ok' | 'insufficient' | 'failed';
export type LiveDeps = {
  now(): number;
  newConnId(): string;
  create(image: string, connId: string, scene: SwapScene, outfit?: string, resolution?: LiveResolution, background?: string): Promise<CreateResult>;
  state(liveId: string): Promise<LiveState | null>;
  hangup(liveId: string, connId: string, clientSecret: string): Promise<boolean>;
  /** Calls not settled yet, for one user or for everyone. */
  open(userId?: string): Promise<LiveRow[]>;
  /** Calls of this user that ended with unpaid seconds. */
  unpaid(userId: string): Promise<LiveRow[]>;
  insert(userId: string, sessionId: string, live: LiveTicket, mode: SwapMode): Promise<boolean>;
  update(liveId: string, patch: LivePatch): Promise<void>;
  debit(userId: string, points: number, reference: string): Promise<Debit>;
  /** Ends the translated voice of a call at its provider; true when it is gone. */
  revokeVoice(sessionId: string): Promise<boolean>;
};

/** Points still owed for a finished call: seconds the provider billed beyond what was paid, minus the start-up grace. */
export const owedPoints = (billedSeconds: number, paidSeconds: number, mode: SwapMode = 'visual') =>
  Math.max(0, billedSeconds - paidSeconds - GRACE_SECONDS) * swapRate(mode);
export const rowMode = (row: Pick<LiveRow, 'mode'>): SwapMode => (row.mode === 'voice' ? 'voice' : 'visual');

/** True once an open call has gone too long without a paid block. */
export const unpaidTooLong = (row: Pick<LiveRow, 'created_at' | 'last_paid_at'>, nowMs: number) =>
  nowMs - Date.parse(row.last_paid_at ?? row.created_at) > UNPAID_LIMIT_SECONDS * 1000;

const iso = (ms: number) => new Date(ms).toISOString();
const settleRef = (liveId: string) => `vidu:settle:${liveId}`;

/** Ends a call at the provider if needed, then settles it against the provider's own bill. */
export async function closeLive(d: LiveDeps, row: LiveRow): Promise<'settled' | 'unpaid' | 'pending'> {
  const ended = row.ended_at ?? iso(d.now());
  // The voice is billed to the owner by the minute: it never outlives the call, whatever happens to the video side.
  let voiceClosed = true;
  for (const kind of ['voice_session', 'caption_session'] as const) {
    const id = row[kind];
    if (!id) continue;
    if (await d.revokeVoice(id)) await d.update(row.live_id, { [kind]: null });
    else voiceClosed = false;
  }
  let s = await d.state(row.live_id);
  if (s?.status !== 'ended') {
    if (row.client_secret) await d.hangup(row.live_id, row.conn_id, row.client_secret);
    s = await d.state(row.live_id);
  }
  if (s?.status !== 'ended') {
    // Not confirmed ended: keep the credential to try again, unless the provider's own limits have long passed.
    if (d.now() - Date.parse(row.created_at) > GIVE_UP_SECONDS * 1000) {
      if (!voiceClosed) { await d.update(row.live_id, { ended_at: ended }); return 'pending'; }
      await d.update(row.live_id, { ended_at: ended, client_secret: null, close_reason: 'unconfirmed', settled_at: iso(d.now()) });
      return 'settled';
    }
    await d.update(row.live_id, { ended_at: ended });
    return 'pending';
  }
  if (!voiceClosed) { await d.update(row.live_id, { ended_at: ended, client_secret: null }); return 'pending'; }
  const base: LivePatch = { ended_at: ended, client_secret: null, billed_seconds: s.billedSeconds, settled_at: iso(d.now()) };
  const owed = owedPoints(s.billedSeconds, row.paid_seconds, rowMode(row));
  if (owed > 0) {
    const r = await d.debit(row.user_id, owed, settleRef(row.live_id));
    if (r === 'failed') { await d.update(row.live_id, { ended_at: ended }); return 'pending'; }
    if (r === 'insufficient') { await d.update(row.live_id, { ...base, close_reason: 'unpaid' }); return 'unpaid'; }
  }
  await d.update(row.live_id, { ...base, close_reason: s.closeReason || 'ended' });
  return 'settled';
}

export type StartReply = { status: 'ready'; live: LiveTicket } | { status: 'refused'; error: 'insufficient' | CreateError };

/** One call per account: older calls are ended and settled first, and nothing starts while seconds are owed. */
export async function startLive(d: LiveDeps, userId: string, sessionId: string, image: string, mode: SwapMode = 'visual', scene: SwapScene = 'avatar', outfit?: string, resolution?: LiveResolution, background?: string): Promise<StartReply> {
  for (const row of await d.open(userId)) await closeLive(d, row);
  for (const row of await d.unpaid(userId)) {
    const r = await d.debit(userId, owedPoints(row.billed_seconds ?? 0, row.paid_seconds, rowMode(row)), settleRef(row.live_id));
    if (r !== 'ok') return { status: 'refused', error: r === 'insufficient' ? 'insufficient' : 'failed' };
    await d.update(row.live_id, { close_reason: 'settled_late' });
  }
  const connId = d.newConnId();
  const made = await d.create(image, connId, scene, outfit, resolution, background);
  if (!made.ok) return { status: 'refused', error: made.error };
  if (!(await d.insert(userId, sessionId, made.live, mode))) {
    await d.hangup(made.live.liveId, connId, made.live.clientSecret); // untracked calls are never handed out
    return { status: 'refused', error: 'failed' };
  }
  return { status: 'ready', live: made.live };
}

export async function releaseLive(d: LiveDeps, userId: string): Promise<void> {
  for (const row of await d.open(userId)) await closeLive(d, row);
}

/** Scheduler pass: ends calls that stopped paying and settles the ones already ended. */
export async function sweepLives(d: LiveDeps): Promise<{ checked: number; closed: number }> {
  let closed = 0;
  const rows = await d.open();
  for (const row of rows) {
    if (!row.ended_at && !unpaidTooLong(row, d.now())) continue;
    if ((await closeLive(d, row)) !== 'pending') closed += 1;
  }
  return { checked: rows.length, closed };
}
