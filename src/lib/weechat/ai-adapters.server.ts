// Provider-neutral async AI adapters (server-only). Replicate is wired when REPLICATE_API_TOKEN is set; otherwise fail closed.
import type { AiTaskKind } from './ai-pricing';
import { isAiTaskAvailable } from './ai-availability';

// The provider bills per output second by resolution; 720 costs about what 5 points/s earns.
export const CHARACTER_SWAP_RESOLUTION: '480' | '720' = '480';
export type CharacterSwapInput = { videoUrl: string; characterImage: string };
export type ProviderJob = { providerJobId: string };
export type ProviderStatus = { state: 'pending' | 'processing' | 'completed' | 'failed'; resultUrls?: string[] };

export interface AsyncAiAdapter {
  name: string;
  submitCharacterSwap?(input: CharacterSwapInput): Promise<ProviderJob>;
  uploadVideo?(bytes: Uint8Array): Promise<string>;
  status(providerJobId: string): Promise<ProviderStatus>;
}

export class AdapterUnavailable extends Error { constructor(public kind: AiTaskKind) { super('provider_not_configured'); } }
export class ProviderBilling extends Error { constructor() { super('provider_billing'); } }

const API = 'https://api.replicate.com/v1';

type Prediction = { id: string; status: string; output?: unknown; error?: unknown };

function replicateAdapter(token: string): AsyncAiAdapter {
  const call = async (path: string, body?: unknown): Promise<Prediction> => {
    const res = await fetch(`${API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Weechat/1.0', 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (res.status === 402) throw new ProviderBilling();
    if (!res.ok) throw new Error(`Replicate [${res.status}]: ${(await res.text()).slice(0, 300)}`);
    return res.json() as Promise<Prediction>;
  };
  const urls = (o: unknown): string[] => (Array.isArray(o) ? o : [o]).filter((u): u is string => typeof u === 'string');
  return {
    name: 'replicate',
    async submitCharacterSwap(i) {
      const p = await call('/models/wan-video/wan-2.2-animate-replace/predictions', { input: { video: i.videoUrl, character_image: i.characterImage, resolution: CHARACTER_SWAP_RESOLUTION, merge_audio: true } });
      return { providerJobId: p.id };
    },
    async uploadVideo(bytes) {
      const form = new FormData();
      form.append('content', new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'video/mp4' }), 'source.mp4');
      const res = await fetch(`${API}/files`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
      if (res.status === 402) throw new ProviderBilling();
      if (!res.ok) throw new Error(`replicate upload ${res.status}: ${await res.text()}`);
      const f = (await res.json()) as { urls?: { get?: string } };
      if (!f.urls?.get) throw new Error('replicate upload: no url');
      return f.urls.get;
    },
    async status(id) {
      const p = await call(`/predictions/${encodeURIComponent(id)}`);
      if (p.status === 'succeeded') return { state: 'completed', resultUrls: urls(p.output) };
      if (p.status === 'failed' || p.status === 'canceled') return { state: 'failed' };
      return { state: p.status === 'processing' ? 'processing' : 'pending' };
    },
  };
}

/** Returns a configured adapter or throws AdapterUnavailable. Reads env inside the call. */
export function getAdapter(kind: AiTaskKind): AsyncAiAdapter {
  if (!isAiTaskAvailable(kind)) throw new AdapterUnavailable(kind);
  const token = process.env['REPLICATE_API_TOKEN'];
  if (token) return replicateAdapter(token);
  throw new AdapterUnavailable(kind);
}
