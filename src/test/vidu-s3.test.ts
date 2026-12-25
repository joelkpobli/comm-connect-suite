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
    const sent = JSON.parse(String(options.body)) as { prompt: string };
    expect(sent).toEqual({ model: 'vidu-s3', images: [image], enhance: true, resolution: '720p', moderation: 'lenient', prompt: expect.any(String) });
    // No choice sent (older Windows builds): the avatar keeps its own setting, not the caller's room.
    expect(sent.prompt).toContain('Replace the entire person');
    expect(sent.prompt).toContain('Replace the live video background with the setting shown behind the character in the reference image');
    expect(sent.prompt).not.toContain('Preserve the live video background');
    expect(result).toMatchObject({ ok: true, live: { liveId: 'live-s3', connId: 'connection' } });
  });

  it('asks for a real-camera look that keeps the hair, skin and movements, with or without an outfit', async () => {
    const prompts: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      prompts.push((JSON.parse(String(options.body)) as { prompt: string }).prompt);
      return new Response('{}', { status: 200 });
    }));
    await createLive('test-key', 'avatar', 'c', 'avatar');
    await createLive('test-key', 'avatar', 'c', 'room', 'outfit');
    await createLive('test-key', 'avatar', 'c', 'library', undefined, '720p', 'background');
    expect(prompts).toHaveLength(3);
    for (const p of prompts) {
      expect(p).toContain('individual hair strands');
      expect(p).toContain('natural skin texture');
      expect(p).toContain('no beautification, smoothing or retouching');
      expect(p).toContain('movements smooth and natural');
    }
  });

  it('asks for the décor the caller chose: the avatar\'s own setting, or the caller\'s real room', async () => {
    const prompts: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      prompts.push((JSON.parse(String(options.body)) as { prompt: string }).prompt);
      return new Response('{}', { status: 200 });
    }));
    await createLive('test-key', 'data:image/jpeg;base64,YXZhdGFy', 'c', 'avatar');
    await createLive('test-key', 'data:image/jpeg;base64,YXZhdGFy', 'c', 'room');
    expect(prompts[0]).toContain('Replace the live video background with the setting shown behind the character');
    expect(prompts[0]).not.toContain('Preserve the live video background');
    expect(prompts[1]).toContain('Preserve the live video background');
    expect(prompts[1]).not.toContain('Replace the live video background');
    for (const p of prompts) expect(p).toContain('Replace the entire person');
  });

  it('sends the outfit as a second reference and asks to dress the avatar in it, whatever the décor', async () => {
    const sent: { prompt: string; images: string[]; resolution: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      sent.push(JSON.parse(String(options.body)) as { prompt: string; images: string[]; resolution: string });
      return new Response('{}', { status: 200 });
    }));
    const avatar = 'data:image/jpeg;base64,YXZhdGFy', outfit = 'data:image/jpeg;base64,dGVudWU=';
    await createLive('test-key', avatar, 'c', 'avatar', outfit);
    await createLive('test-key', avatar, 'c', 'room', outfit);
    for (const s of sent) {
      expect(s.images).toEqual([avatar, outfit]);
      expect(s.resolution).toBe('720p');
      expect(s.prompt).toContain('character in the first reference image');
      expect(s.prompt).toContain('clothing shown in the second reference image');
    }
    expect(sent[0]?.prompt).toContain('setting shown behind the character in the first reference image');
    expect(sent[1]?.prompt).toContain('Preserve the live video background');
  });

  it('keeps the library backdrop as the second reference, separate from the character, at the chosen resolution', async () => {
    const requests: { prompt: string; images: string[]; resolution: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, options: RequestInit) => {
      requests.push(JSON.parse(String(options.body)) as { prompt: string; images: string[]; resolution: string });
      return new Response('{}', { status: 200 });
    }));
    for (const resolution of ['720p', '1080p'] as const) {
      await createLive('test-key', 'avatar', 'c', 'library', undefined, resolution, 'background');
    }
    expect(requests.map(r => r.resolution)).toEqual(['720p', '1080p']);
    for (const r of requests) {
      expect(r.images).toEqual(['avatar', 'background']);
      expect(r.prompt).toContain('background with the setting in the second reference image');
      expect(r.prompt).toContain('never its people or clothing');
    }
  });
  it('never submits more than two references or a library scene without its image', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    expect(await createLive('test', 'avatar', 'c', 'library', 'outfit', '1080p', 'background')).toEqual({ ok: false, error: 'failed' });
    expect(await createLive('test', 'avatar', 'c', 'library')).toEqual({ ok: false, error: 'failed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not hand out incomplete credentials or retry a failed creation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ live: { id: 'incomplete' } }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await createLive('test-key', 'data:image/jpeg;base64,YXZhdGFy', 'connection')).toEqual({ ok: false, error: 'failed' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});