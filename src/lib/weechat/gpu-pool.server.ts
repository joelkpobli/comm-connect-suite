// Swap Live worker pool (server only). Admission is decided atomically in the database
// (gpu_claim_session holds one pool lock); this file only performs provider calls around it.
export type PoolRpc = (name: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
export type PoolCloud = {
  wake(podId: string): Promise<'ready' | 'starting' | 'error'>;
  state(podId: string): Promise<'running' | 'starting' | 'stopped' | 'unknown'>;
  stop(podId: string): Promise<boolean>;
  terminate(podId: string): Promise<boolean>;
  create(idleSeconds: number): Promise<string | null>;
  /** Running servers the orchestrator created at the provider; null when the provider did not answer. */
  created(): Promise<string[] | null>;
};
export type PoolDeps = { rpc: PoolRpc; cloud: PoolCloud; health(url: string): Promise<boolean>; fixedPods: string[]; urlFor(podId: string): string };
export type PoolPhase = 'preparing' | 'connecting' | 'reconnecting' | 'ready' | 'queued' | 'unavailable' | 'ended';
export type PoolReply = { status: 'ready' | 'starting' | 'queued' | 'unavailable' | 'ended'; phase: PoolPhase; url: string | null; position?: number };

type Claim = { action?: string; worker_id?: string; pod_id?: string | null; url?: string | null; worker_status?: string; position?: number; on_demand?: boolean; busy_pods?: string[]; idle_seconds?: number; managed?: boolean; age_seconds?: number };
/** Past this age a created server whose container has still not started is on a stuck host and gets replaced. Measured normal image download: about 3.5 minutes. */
export const STUCK_SECONDS = 360;
const starting = (phase: PoolPhase, url: string | null = null): PoolReply => ({ status: 'starting', phase, url });
const unavailable: PoolReply = { status: 'unavailable', phase: 'unavailable', url: null };

const setWorker = (d: PoolDeps, id: string, v: { status?: string; pod?: string; url?: string; managed?: boolean; error?: string }) =>
  d.rpc('gpu_worker_set', { p_worker_id: id, p_status: v.status ?? null, p_pod_id: v.pod ?? null, p_url: v.url ?? null, p_managed: v.managed ?? null, p_error: v.error ?? null });

/** Shuts down workers the database retired under its lock; a worker with an open call is never returned. */
export async function reapWorkers(d: PoolDeps): Promise<number> {
  const r = await d.rpc('gpu_reap');
  const rows = (Array.isArray(r.data) ? r.data : []) as { id: string; pod_id: string | null; managed: boolean }[];
  let stopped = 0;
  for (const w of rows) {
    const done = !w.pod_id || (await (w.managed ? d.cloud.terminate(w.pod_id) : d.cloud.stop(w.pod_id))) || (await d.cloud.state(w.pod_id)) === 'stopped';
    // Left as "stopping" when the provider refused: the next sweep retries, and the pod is never reused meanwhile.
    if (done) { await setWorker(d, w.id, { status: 'stopped' }); stopped++; }
  }
  return stopped;
}

/**
 * Safety sweep, run on a schedule while a server is on: retires idle workers, then deletes servers the
 * orchestrator created that no worker row tracks any more (a paid server nobody would ever switch off).
 */
export async function sweepPool(d: PoolDeps): Promise<{ stopped: number; orphans: number }> {
  const stopped = await reapWorkers(d);
  const live = await d.rpc('gpu_live_pods');
  const v = (live.data ?? null) as { pods?: string[]; pending?: boolean } | null;
  // A worker row still waiting for its server id may own a server created a moment ago: leave everything alone.
  if (live.error || !v || v.pending) return { stopped, orphans: 0 };
  const tracked = new Set([...(v.pods ?? []), ...d.fixedPods]);
  let orphans = 0;
  for (const pod of (await d.cloud.created()) ?? []) {
    if (!tracked.has(pod) && (await d.cloud.terminate(pod))) orphans++;
  }
  return { stopped, orphans };
}

async function startWorker(d: PoolDeps, c: Claim): Promise<PoolReply> {
  const id = c.worker_id ?? '';
  const busy = new Set(c.busy_pods ?? []);
  for (const pod of d.fixedPods) {
    if (busy.has(pod) || (await d.cloud.wake(pod)) === 'error') continue;
    const set = await setWorker(d, id, { pod, url: d.urlFor(pod), managed: false });
    if (set.error) { await setWorker(d, id, { status: 'failed', error: 'pod_busy' }); return starting('preparing'); }
    return starting('preparing');
  }
  if (c.on_demand) {
    const pod = await d.cloud.create(c.idle_seconds ?? 180);
    if (pod) { await setWorker(d, id, { pod, url: d.urlFor(pod), managed: true }); return starting('preparing'); }
  }
  await setWorker(d, id, { status: 'failed', error: 'no_gpu' });
  return unavailable;
}

/** One poll of the Windows app: admits, queues, starts a worker when needed, and reports the real state. */
export async function requestSession(d: PoolDeps, userId: string, sessionId: string): Promise<PoolReply> {
  await reapWorkers(d);
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await d.rpc('gpu_claim_session', { p_user_id: userId, p_session_id: sessionId, p_fixed_pods: d.fixedPods.length });
    if (r.error) { console.error('gpu_claim_session', r.error.message); return unavailable; }
    const c = (r.data ?? {}) as Claim;
    if (c.action === 'ended') return { status: 'ended', phase: 'ended', url: null };
    if (c.action === 'unavailable') return unavailable;
    if (c.action === 'queued') return { status: 'queued', phase: 'queued', url: null, position: Math.max(1, Number(c.position) || 1) };
    if (c.action === 'create') return startWorker(d, c);
    if (c.action !== 'assigned' || !c.worker_id) return unavailable;
    if (!c.url || !c.pod_id) return starting('preparing');
    if (await d.health(c.url)) {
      if (c.worker_status !== 'ready') await setWorker(d, c.worker_id, { status: 'ready' });
      return { status: 'ready', phase: 'ready', url: c.url };
    }
    if (c.worker_status === 'starting') {
      // Only servers the pool created are replaced, and only once the old one is really gone (never two paid at once).
      const stuck = c.managed === true && (c.age_seconds ?? 0) >= STUCK_SECONDS && (await d.cloud.state(c.pod_id)) === 'starting';
      if (!stuck || !(await d.cloud.terminate(c.pod_id))) return starting('connecting', c.url);
      await setWorker(d, c.worker_id, { status: 'failed', error: 'host_stuck' });
      continue;
    }
    // Marked ready but silent: either a short network cut or the pod shut itself down while idle.
    if ((await d.cloud.state(c.pod_id)) !== 'stopped') return starting('reconnecting', c.url);
    await setWorker(d, c.worker_id, { status: 'stopped', error: 'pod_exited' });
  }
  return starting('preparing');
}

export async function releaseSession(d: PoolDeps, userId: string, sessionId: string | null, reason = 'client') {
  await d.rpc('gpu_end_session', { p_user_id: userId, p_session_id: sessionId, p_reason: reason });
  await reapWorkers(d);
}
