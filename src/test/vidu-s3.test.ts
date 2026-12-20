import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLive } from '@/lib/weechat/vidu.server';

afterEach(() => vi.unstubAllGlobals());

describe('Vidu S3 session creation', () => {
  it('selects S3 with the reference avatar, replacement prompt and supported resolution, without S2 fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      live: { id: 'live-s3', model: 'vidu-s3', resolution: '720p' },
      client_secret: 'session-secret', render_uid: 'render',
      rtc: { app_id: 'app', channel_id: 'channel', user_id: 'user', token: 'rtc-token', token_expire_at: 123 },
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const image = 'data:image/jpeg;base64,YXZhdGFy';
    const result = await createLive('test-key', image, 'connection');
    expect(fetchMock).toHaveBeenCalledOnce();
    const call = fetchMock.mock.calls[0];
    if (!call) throw new Error('missing creation request');
    const [url, options] = call as [string, RequestInit];
    expect(url).toBe('https://api.vidu.com/live/v1/streams');
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({ Authorization: 'test-key', 'Content-Type': 'application/json' });
    expect(JSON.parse(String(options.body))).toEqual({
      model: 'vidu-s3', images: [image], enhance: true, resolution: '720p', moderation: 'strict',
      prompt: 'Replace the entire person in the live video with the character in the reference image, including face, body, hair and clothing. Follow the original person\'s movements, gestures and facial expressions. Preserve the live video background and camera framing.',
    });
    expect(result).toMatchObject({ ok: true, live: { liveId: 'live-s3', connId: 'connection' } });
  });

  it('does not hand out incomplete credentials or retry a failed creation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ live: { id: 'incomplete' } }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await createLive('test-key', 'data:image/jpeg;base64,YXZhdGFy', 'connection')).toEqual({ ok: false, error: 'failed' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});