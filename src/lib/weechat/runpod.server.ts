// RunPod control (server only). A worker runs only while calls need it: the pool
// orchestrator (gpu-pool.server) decides, this file only talks to the provider.
export const DEFAULT_POD_ID = 'xq7gbs0setvvxg';
export const podUrl = (podId: string, port = 8888) => `https://${podId}-${port}.proxy.runpod.net`;
const validPod = (podId: string) => /^[a-z0-9]{6,40}$/.test(podId);

type PodState = { desiredStatus?: string; runtime?: { uptimeInSeconds?: number } | null } | null;
type Gql = { data?: Record<string, unknown>; errors?: { message: string }[] } | null;

async function gql(key: string, query: string): Promise<Gql> {
  try {
    const r = await fetch('https://api.runpod.io/graphql', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query }), signal: AbortSignal.timeout(15000),
    });
    return (await r.json().catch(() => null)) as Gql;
  } catch { return null; }
}
const failed = (r: Gql, what: string) => {
  if (r && !r.errors?.length) return false;
  console.error(what, r?.errors?.[0]?.message ?? 'no_response');
  return true;
};

/** Decides what to do from the pod state: already running, booting, or must be resumed. */
export function podAction(p: PodState): 'ready' | 'starting' | 'resume' {
  if (p?.desiredStatus === 'RUNNING') return p.runtime ? 'ready' : 'starting';
  return 'resume';
}

export async function wakePod(key: string, podId: string): Promise<'ready' | 'starting' | 'error'> {
  if (!validPod(podId)) return 'error';
  const s = await gql(key, `query { pod(input: { podId: "${podId}" }) { desiredStatus runtime { uptimeInSeconds } } }`);
  const action = podAction((s?.data?.['pod'] ?? null) as PodState);
  if (action !== 'resume') return action;
  const r = await gql(key, `mutation { podResume(input: { podId: "${podId}", gpuCount: 1 }) { id desiredStatus } }`);
  return failed(r, 'podResume') ? 'error' : 'starting';
}

export type PodRunState = 'running' | 'starting' | 'stopped' | 'unknown';
export async function podRunState(key: string, podId: string): Promise<PodRunState> {
  if (!validPod(podId)) return 'unknown';
  const s = await gql(key, `query { pod(input: { podId: "${podId}" }) { desiredStatus runtime { uptimeInSeconds } } }`);
  if (!s || s.errors?.length || !s.data) return 'unknown';
  const p = s.data['pod'] as PodState;
  if (!p) return 'stopped'; // the pod no longer exists
  return p.desiredStatus === 'RUNNING' ? (p.runtime ? 'running' : 'starting') : 'stopped';
}

export async function stopPod(key: string, podId: string): Promise<boolean> {
  if (!validPod(podId)) return false;
  return !failed(await gql(key, `mutation { podStop(input: { podId: "${podId}" }) { id desiredStatus } }`), 'podStop');
}

/** Only for workers the orchestrator created itself; never called on the user's own pods. */
export async function terminatePod(key: string, podId: string): Promise<boolean> {
  if (!validPod(podId)) return false;
  return !failed(await gql(key, `mutation { podTerminate(input: { podId: "${podId}" }) }`), 'podTerminate');
}

export const WORKER_NAME = 'weechat-worker';
/** Running servers created by the orchestrator (recognised by their name); null when the provider did not answer. */
export async function listWorkerPods(key: string): Promise<string[] | null> {
  const r = await gql(key, 'query { myself { pods { id name desiredStatus } } }');
  if (failed(r, 'podList')) return null;
  const pods = ((r?.data?.['myself'] as { pods?: { id?: string; name?: string; desiredStatus?: string }[] } | null)?.pods ?? []);
  return pods.filter(p => p.name === WORKER_NAME && p.desiredStatus === 'RUNNING' && !!p.id && validPod(p.id)).map(p => p.id as string);
}

export type CreatePodOptions = { image: string; idleSeconds: number; supabaseUrl: string; supabaseKey: string; networkVolumeId?: string };
const PY = '/workspace/venv/bin/python';
// Shared-volume mode: the engine and its Python environment live on the volume (cloud/gateway/install_deps.sh).
const VOLUME_BOOT = `cd /workspace/weechat/cloud/gateway && (nohup ${PY} idle_guard.py > idle.log 2>&1 &) ; WEECHAT_ENGINE=liveportrait_engine LIVEPORTRAIT_DIR=/workspace/LivePortrait WEECHAT_AVATAR_DIR=/workspace/weechat/cloud/gateway/avatars PORT=8888 ${PY} server.py`;
// Frozen-image mode: everything is inside the image (cloud/gateway/Dockerfile), so no volume and any data centre.
const IMAGE_BOOT = 'bash /opt/weechat/start.sh';
const str = (v: string) => JSON.stringify(v);

/** Provider input for one worker; null when the volume id is malformed. Without a volume the image must be the frozen one. */
export function podCreateInput(o: CreatePodOptions): string | null {
  if (o.networkVolumeId !== undefined && !/^[a-z0-9]{6,40}$/.test(o.networkVolumeId)) return null;
  const env = [['IDLE_SECONDS', String(o.idleSeconds + 60)], ['WEECHAT_MANAGED', '1'], ['SUPABASE_URL', o.supabaseUrl], ['SUPABASE_PUBLISHABLE_KEY', o.supabaseKey]]
    .map(([k, v]) => `{ key: ${str(k ?? '')}, value: ${str(v ?? '')} }`).join(', ');
  const boot = o.networkVolumeId
    ? `networkVolumeId: ${str(o.networkVolumeId)}, volumeMountPath: "/workspace", dockerArgs: ${str(`bash -c ${str(VOLUME_BOOT)}`)}`
    : `dockerArgs: ${str(IMAGE_BOOT)}`;
  return `cloudType: SECURE, gpuCount: 1, gpuTypeId: "NVIDIA GeForce RTX 4090", name: ${str(WORKER_NAME)}, imageName: ${str(o.image)}, containerDiskInGb: 50, volumeInGb: 0, ports: "8888/http", ${boot}, env: [${env}]`;
}

/** Extra worker on any free RTX 4090. Off unless gpu_settings.on_demand_create is true. */
export async function createPod(key: string, o: CreatePodOptions): Promise<string | null> {
  const input = podCreateInput(o);
  if (!input) return null;
  const r = await gql(key, `mutation { podFindAndDeployOnDemand(input: { ${input} }) { id } }`);
  if (failed(r, 'podCreate')) return null;
  const id = (r?.data?.['podFindAndDeployOnDemand'] as { id?: string } | null)?.id;
  return id && validPod(id) ? id : null;
}
