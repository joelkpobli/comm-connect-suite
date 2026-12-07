import { describe, it, expect } from 'vitest';
import { podAction, podCreateInput, podUrl } from '@/lib/weechat/runpod.server';
import { workerOptions } from '@/lib/weechat/gpu-pool-deps.server';
describe('GPU on-demand wake', () => {
  it('resumes a stopped pod', () => expect(podAction({ desiredStatus: 'EXITED' })).toBe('resume'));
  it('waits for a booting pod', () => expect(podAction({ desiredStatus: 'RUNNING', runtime: null })).toBe('starting'));
  it('uses a running pod', () => expect(podAction({ desiredStatus: 'RUNNING', runtime: { uptimeInSeconds: 5 } })).toBe('ready'));
  it('builds the pod address', () => expect(podUrl('abc123')).toBe('https://abc123-8888.proxy.runpod.net'));
});

describe('GPU worker creation', () => {
  const base = { idleSeconds: 180, supabaseUrl: 'https://x.supabase.co', supabaseKey: 'pk' };
  it('starts the frozen image without a shared volume or an install step', () => {
    const q = podCreateInput({ ...base, image: 'ghcr.io/o/weechat-gpu:7' }) ?? '';
    expect(q).toContain('imageName: "ghcr.io/o/weechat-gpu:7"');
    expect(q).toContain('dockerArgs: "bash /opt/weechat/start.sh"');
    expect(q).not.toContain('networkVolumeId');
    expect(q).not.toContain('/workspace');
    expect(q).toContain('{ key: "WEECHAT_MANAGED", value: "1" }');
    expect(q).toContain('{ key: "IDLE_SECONDS", value: "240" }');
  });
  it('keeps the shared-volume start as the fallback', () => {
    const q = podCreateInput({ ...base, image: 'runpod/pytorch:x', networkVolumeId: 'ouyq13l7cg' }) ?? '';
    expect(q).toContain('networkVolumeId: "ouyq13l7cg", volumeMountPath: "/workspace"');
    expect(q).toContain('/workspace/venv/bin/python server.py');
  });
  it('refuses a malformed volume id', () => expect(podCreateInput({ ...base, image: 'i', networkVolumeId: 'bad id"' })).toBeNull());
  it('tries the fast shared-volume start first and the frozen image only as the fallback', () => {
    const o = workerOptions({ RUNPOD_FROZEN_IMAGE: 'ghcr.io/o/weechat-gpu:7' });
    expect(o.map(x => x.image)).toEqual(['runpod/pytorch:2.1.0-cu1281-torch280-ubuntu2404', 'ghcr.io/o/weechat-gpu:7']);
    expect(o[0]?.networkVolumeId).toBe('ouyq13l7cg');
    expect(o[1]?.networkVolumeId).toBeUndefined();
  });
  it('uses the shared volume alone when no frozen image is configured', () => expect(workerOptions({})).toHaveLength(1));
});
