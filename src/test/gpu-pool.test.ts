import { describe, expect, it, vi } from 'vitest';
import { releaseSession, requestSession, STUCK_SECONDS, sweepPool, type PoolDeps } from '@/lib/weechat/gpu-pool.server';

// The database decides admission; here it is scripted so only provider handling is exercised.
function pool(claims: unknown[], over: Partial<PoolDeps['cloud']> = {}, reap: unknown[] = [], healthy = false, live: unknown = { pods: [], pending: false }) {
  const calls: [string, Record<string, unknown> | undefined][] = [];
  const queue = [...claims];
  const cloud = { wake: vi.fn(async () => 'starting' as const), state: vi.fn(async () => 'running' as const), stop: vi.fn(async () => true), terminate: vi.fn(async () => true), create: vi.fn(async () => 'newpod0001'), created: vi.fn(async (): Promise<string[] | null> => []), ...over };
  const deps: PoolDeps = {
    cloud, fixedPods: ['fixedpod01'], urlFor: id => `https://${id}.test`, health: vi.fn(async () => healthy),
    rpc: async (name, args) => { calls.push([name, args]); return { data: name === 'gpu_reap' ? reap : name === 'gpu_live_pods' ? live : name === 'gpu_claim_session' ? queue.shift() : null, error: null }; },
  };
  const sets = () => calls.filter(c => c[0] === 'gpu_worker_set').map(c => c[1]);
  return { deps, cloud, calls, sets };
}
const create = { action: 'create', worker_id: 'w1', on_demand: false, busy_pods: [], idle_seconds: 180 };

describe('Swap Live worker pool', () => {
  it('starts the existing server when every server is off', async () => {
    const p = pool([create]);
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'preparing' });
    expect(p.cloud.wake).toHaveBeenCalledWith('fixedpod01');
    expect(p.sets()[0]).toMatchObject({ p_worker_id: 'w1', p_pod_id: 'fixedpod01', p_managed: false });
  });
  it('reuses a running server without starting anything', async () => {
    const p = pool([{ action: 'assigned', worker_id: 'w1', pod_id: 'fixedpod01', url: 'https://x.test', worker_status: 'ready' }], {}, [], true);
    expect(await requestSession(p.deps, 'u', 's')).toEqual({ status: 'ready', phase: 'ready', url: 'https://x.test' });
    expect(p.cloud.wake).not.toHaveBeenCalled();
    expect(p.cloud.create).not.toHaveBeenCalled();
  });
  it('reports ready only once the video engine answers, not when the server is merely on', async () => {
    const p = pool([{ action: 'assigned', worker_id: 'w1', pod_id: 'fixedpod01', url: 'https://x.test', worker_status: 'starting' }]);
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'connecting' });
    expect(p.sets()).toHaveLength(0);
  });
  it('never creates an extra paid server unless that option is switched on', async () => {
    const p = pool([create], { wake: vi.fn(async () => 'error' as const) });
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'unavailable' });
    expect(p.cloud.create).not.toHaveBeenCalled();
    expect(p.sets()[0]).toMatchObject({ p_status: 'failed', p_error: 'no_gpu' });
  });
  it('falls back to a new server when the existing one cannot start and the option is on', async () => {
    const p = pool([{ ...create, on_demand: true }], { wake: vi.fn(async () => 'error' as const) });
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting' });
    expect(p.sets()[0]).toMatchObject({ p_pod_id: 'newpod0001', p_managed: true });
  });
  it('does not resume a server already used by another worker', async () => {
    const p = pool([{ ...create, busy_pods: ['fixedpod01'] }]);
    await requestSession(p.deps, 'u', 's');
    expect(p.cloud.wake).not.toHaveBeenCalled();
  });
  it('restarts a server that switched itself off while idle', async () => {
    const p = pool([{ action: 'assigned', worker_id: 'w1', pod_id: 'fixedpod01', url: 'https://x.test', worker_status: 'ready' }, { ...create, worker_id: 'w2' }], { state: vi.fn(async () => 'stopped' as const) });
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'preparing' });
    expect(p.sets()[0]).toMatchObject({ p_worker_id: 'w1', p_status: 'stopped' });
    expect(p.sets()[1]).toMatchObject({ p_worker_id: 'w2', p_pod_id: 'fixedpod01' });
  });
  it('keeps a call on its server during a short network cut', async () => {
    const p = pool([{ action: 'assigned', worker_id: 'w1', pod_id: 'fixedpod01', url: 'https://x.test', worker_status: 'ready' }]);
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'reconnecting' });
    expect(p.sets()).toHaveLength(0);
  });
  const booting = { action: 'assigned', worker_id: 'w1', pod_id: 'newpod0001', url: 'https://x.test', worker_status: 'starting', managed: true };
  it('replaces a created server whose machine never started it', async () => {
    const p = pool([{ ...booting, age_seconds: STUCK_SECONDS }, { ...create, worker_id: 'w2', on_demand: true }], { state: vi.fn(async () => 'starting' as const), wake: vi.fn(async () => 'error' as const), create: vi.fn(async () => 'newpod0002') });
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'preparing' });
    expect(p.cloud.terminate).toHaveBeenCalledWith('newpod0001');
    expect(p.sets()[0]).toMatchObject({ p_worker_id: 'w1', p_status: 'failed', p_error: 'host_stuck' });
    expect(p.sets()[1]).toMatchObject({ p_worker_id: 'w2', p_pod_id: 'newpod0002', p_managed: true });
  });
  it('keeps waiting for a server that is still within its normal start time', async () => {
    const p = pool([{ ...booting, age_seconds: STUCK_SECONDS - 1 }], { state: vi.fn(async () => 'starting' as const) });
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'connecting' });
    expect(p.cloud.terminate).not.toHaveBeenCalled();
  });
  it('keeps a server whose engine is loading, however long it has been', async () => {
    const p = pool([{ ...booting, age_seconds: STUCK_SECONDS + 60 }]);
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'connecting' });
    expect(p.cloud.terminate).not.toHaveBeenCalled();
  });
  it('does not start a second server while the stuck one cannot be removed', async () => {
    const p = pool([{ ...booting, age_seconds: STUCK_SECONDS }], { state: vi.fn(async () => 'starting' as const), terminate: vi.fn(async () => false) });
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'starting', phase: 'connecting' });
    expect(p.cloud.create).not.toHaveBeenCalled();
    expect(p.sets()).toHaveLength(0);
  });
  it('never replaces the owner’s own fixed server', async () => {
    const p = pool([{ ...booting, pod_id: 'fixedpod01', managed: false, age_seconds: STUCK_SECONDS }], { state: vi.fn(async () => 'starting' as const) });
    await requestSession(p.deps, 'u', 's');
    expect(p.cloud.terminate).not.toHaveBeenCalled();
  });
  it('tells a waiting user their place in the queue', async () => {
    const p = pool([{ action: 'queued', position: 2 }]);
    expect(await requestSession(p.deps, 'u', 's')).toMatchObject({ status: 'queued', position: 2 });
  });
  it('stops the user’s own server but deletes only servers it created', async () => {
    const p = pool([], {}, [{ id: 'a', pod_id: 'fixedpod01', managed: false }, { id: 'b', pod_id: 'newpod0001', managed: true }]);
    await releaseSession(p.deps, 'u', 's');
    expect(p.cloud.stop).toHaveBeenCalledWith('fixedpod01');
    expect(p.cloud.terminate).toHaveBeenCalledTimes(1);
    expect(p.cloud.terminate).toHaveBeenCalledWith('newpod0001');
    expect(p.sets().map(s => s?.['p_status'])).toEqual(['stopped', 'stopped']);
  });
  it('keeps a server reserved when the provider refuses to stop it', async () => {
    const p = pool([], { stop: vi.fn(async () => false) }, [{ id: 'a', pod_id: 'fixedpod01', managed: false }]);
    await releaseSession(p.deps, 'u', 's');
    expect(p.sets()).toHaveLength(0);
  });
});

describe('Swap Live safety sweep', () => {
  it('switches off an idle server when no user passes by', async () => {
    const p = pool([], {}, [{ id: 'a', pod_id: 'fixedpod01', managed: false }]);
    expect(await sweepPool(p.deps)).toEqual({ stopped: 1, orphans: 0 });
    expect(p.cloud.stop).toHaveBeenCalledWith('fixedpod01');
  });
  it('deletes a created server that no worker tracks any more', async () => {
    const p = pool([], { created: vi.fn(async () => ['newpod0001', 'lostpod002']) }, [], false, { pods: ['newpod0001'], pending: false });
    expect(await sweepPool(p.deps)).toEqual({ stopped: 0, orphans: 1 });
    expect(p.cloud.terminate).toHaveBeenCalledTimes(1);
    expect(p.cloud.terminate).toHaveBeenCalledWith('lostpod002');
  });
  it('leaves servers alone while one is still being created', async () => {
    const p = pool([], { created: vi.fn(async () => ['lostpod002']) }, [], false, { pods: [], pending: true });
    expect(await sweepPool(p.deps)).toEqual({ stopped: 0, orphans: 0 });
    expect(p.cloud.terminate).not.toHaveBeenCalled();
  });
  it('deletes nothing when the provider list is unavailable', async () => {
    const p = pool([], { created: vi.fn(async () => null) });
    expect(await sweepPool(p.deps)).toEqual({ stopped: 0, orphans: 0 });
    expect(p.cloud.terminate).not.toHaveBeenCalled();
  });
});
