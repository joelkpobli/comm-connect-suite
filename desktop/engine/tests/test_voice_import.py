"""Rules of voice import and translated return, without a real microphone or provider credits."""
import asyncio
import base64
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import wave

import numpy as np
from aiohttp import web

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_voice as V


def wav(path, seconds):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(8000)
        w.writeframes(b'\0\0' * int(8000 * seconds))


def test_sample():
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / 'voix été.wav'
        wav(p, 29)
        try:
            V.check_sample(str(p))
        except V.VoiceError:
            pass
        else:
            raise AssertionError('accepted a 29-second sample; 30 seconds required')
        wav(p, 30)
        assert V.check_sample(str(p)) == ('wav', 'audio/wav')
        with p.open('wb') as f:
            f.truncate(10 * 1024 * 1024 + 1)
        try:
            V.check_sample(str(p))
        except V.VoiceError:
            pass
        else:
            raise AssertionError('accepted a sample above 10 MiB')


def test_imported_settings():
    voice_id = '12345678-1234-1234-1234-123456789abc'
    t = V.set_task('fr', 'en', voice_id)
    assert t['data']['pipeline']['translations'][0]['speech_generation']['voice_id'] == voice_id
    assert V.mix(np.array([[1., -1.], [0.5, 0.5]])).tolist() == [0, 16383]
    ts = (Path(__file__).resolve().parents[3] / 'src/lib/weechat/voice-clone.server.ts').read_text()
    import re
    chunk = ts.split('export const SAMPLE_LANGS = ')[1].split(' as const;')[0]
    assert set(re.findall(r"'([a-z]+)'", chunk)) == set(V.SAMPLE_LANGS)


async def test_captions():
    seen, texts, stop = {}, [], threading.Event()

    async def service(request):
        ws = web.WebSocketResponse()
        await ws.prepare(request)
        async for msg in ws:
            m = json.loads(msg.data)
            if m['message_type'] == 'set_task':
                seen['task'] = m
                await ws.send_json({'message_type': 'task_status', 'data': {'task_status': 'running'}})
            elif m['message_type'] == 'input_audio_data':
                await ws.send_json({'message_type': 'translated_transcription', 'data': {'transcription': {'text': 'Bonjour !'}}})
                await ws.send_json({'message_type': 'output_audio_data', 'data': {'data': base64.b64encode(b'\0\0'*2400).decode()}})
            elif m['message_type'] == 'end_task':
                seen['ended'] = True
                break
        return ws

    app = web.Application()
    app.router.add_get('/stream', service)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, '127.0.0.1', 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]
    q = asyncio.Queue()
    await q.put(b'\0\0'*2400)
    def on_text(t):
        texts.append(t)
        stop.set()
    try:
        result = await V.captions({'wsUrl': f'ws://127.0.0.1:{port}/stream', 'token': 'test'}, 'en', 'fr', stop, on_text, feed=q)
        await asyncio.sleep(0.05)
        assert result == 'stopped'
        assert texts == ['Bonjour !']
        t = seen['task']['data']['pipeline']
        assert t['transcription']['source_language'] == 'en'
        assert t['translations'][0]['target_language'] == 'fr'
        assert seen['ended']
    finally:
        await runner.cleanup()


if __name__ == '__main__':
    test_sample()
    test_imported_settings()
    asyncio.run(test_captions())
    print('OK sample limits, imported voice, language parity, return EN→FR, stop')
