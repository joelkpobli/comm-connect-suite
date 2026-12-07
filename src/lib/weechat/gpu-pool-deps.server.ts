// Wires the Swap Live pool to the provider (server only), shared by the line request and the safety sweep.
import { createPod, listWorkerPods, podRunState, podUrl, stopPod, terminatePod, wakePod } from './runpod.server';
import type { PoolDeps, PoolRpc } from './gpu-pool.server';

// Legacy pods still have the old global-Python boot command. Only use a fixed pod
// when explicitly configured after its boot command has been upgraded.
export const fixedPods = () => (process.env['RUNPOD_POD_ID'] ?? '').split(',').map(s => s.trim()).filter(Boolean);

// The provider's proxy answers 403 to default script user agents, so the check names itself.
export async function engineHealth(url: string) {
  try {
    const r = await fetch(`${url.replace(/\/+$/, '')}/health`, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'Weechat/1.0' } });
    return r.ok && ((await r.json()) as { ok?: boolean }).ok === true;
  } catch { return false; }
}

export function poolDeps(key: string, rpc: PoolRpc): PoolDeps {
  return {
    rpc, health: engineHealth, fixedPods: fixedPods(), urlFor: id => podUrl(id),
    cloud: {
      wake: id => wakePod(key, id), state: id => podRunState(key, id), stop: id => stopPod(key, id), terminate: id => terminatePod(key, id),
      created: () => listWorkerPods(key),
      // A frozen image (RUNPOD_FROZEN_IMAGE) starts on any data centre; the shared volume stays the fallback when it cannot be placed.
      create: async idleSeconds => {
        const base = { idleSeconds, supabaseUrl: process.env['SUPABASE_URL'] ?? '', supabaseKey: process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['SUPABASE_ANON_KEY'] ?? '' };
        const frozen = (process.env['RUNPOD_FROZEN_IMAGE'] ?? '').trim();
        return (frozen ? await createPod(key, { ...base, image: frozen }) : null) ?? createPod(key, {
          ...base, networkVolumeId: process.env['RUNPOD_NETWORK_VOLUME_ID'] || 'ouyq13l7cg',
          image: process.env['RUNPOD_WORKER_IMAGE'] || 'runpod/pytorch:2.1.0-cu1281-torch280-ubuntu2404',
        });
      },
    },
  };
}
