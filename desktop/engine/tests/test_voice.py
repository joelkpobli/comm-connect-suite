"""Essai de la voix traduite (weechat_voice) sans service extérieur ni crédit.

Un faux service local remplace le fournisseur ; le micro et la sortie sont remplacés par des files.
    python desktop/engine/tests/test_voice.py

Règles vérifiées : le micro n'est envoyé qu'une fois le service prêt ; la voix reçue arrive à la sortie ;
l'arrêt de l'appel ferme proprement la traduction ; deux langues identiques ou une voix inconnue sont
refusées avant toute connexion ; les langues proposées sont celles du site.
"""
import asyncio, base64, json, os, re, sys, threading

import numpy as np
from aiohttp import web

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "desktop", "engine"))
import weechat_voice as V


def test_settings():
    task = V.set_task("fr", "de", "default_high")
    gen = task["data"]["pipeline"]["translations"][0]
    assert gen["target_language"] == "de" and gen["speech_generation"] == {"voice_cloning": False, "voice_id": "default_high"}
    assert task["data"]["pipeline"]["transcription"]["source_language"] == "fr"
    for bad in (("fr", "fr", "default_high"), ("fr", "xx", "default_high"), ("fr", "en", "someone-else")):
        try:
            V.set_task(*bad)
        except V.VoiceError:
            continue
        raise AssertionError(f"réglage accepté à tort : {bad}")


def test_languages_match_site():
    ts = open(os.path.join(ROOT, "src", "lib", "weechat", "palabra.ts"), encoding="utf-8").read()
    block = ts[ts.index("export const PALABRA_LANGUAGES = {"):ts.index("} as const;")]
    assert dict(re.findall(r"(\w+): '([^']+)'", block)) == V.LANGUAGES
    assert set(V.VOICES.values()) == {"default_high", "default_low"}


def test_audio_formats():
    mic = (np.arange(4800) % 100).astype(np.int16)             # 100 ms à 48 kHz
    assert len(V.to_service(mic)) == 2400 * 2                   # 100 ms à 24 kHz, 16 bits
    out = V.to_device(np.array([1, -2, 3], dtype=np.int16).tobytes())
    assert out.shape == (6, 2) and out[:, 0].tolist() == [1, 1, -2, -2, 3, 3] and (out[:, 0] == out[:, 1]).all()


def test_messages():
    pcm = base64.b64encode(b"\x01\x00").decode()
    assert V.parse(json.dumps({"message_type": "output_audio_data", "data": {"data": pcm}})) == ("audio", b"\x01\x00")
    assert V.parse(json.dumps({"message_type": "task_status", "data": json.dumps({"task_status": "running"})})) == ("started", None)
    assert V.parse(json.dumps({"message_type": "translated_transcription", "data": {"transcription": {"text": " Hallo "}}})) == ("heard", "Hallo")
    assert V.parse(json.dumps({"message_type": "error", "data": {"desc": "quota"}})) == ("error", "quota")
    assert V.parse("pas du json") is None and V.parse(json.dumps({"message_type": "autre"})) is None


async def loop_test():
    seen = {"task": None, "audio_before_ready": 0, "audio": 0, "end": False}

    async def service(request):
        ws = web.WebSocketResponse()
        await ws.prepare(request)
        assert request.query["token"] == "tok"
        ready = False
        async for msg in ws:
            m = json.loads(msg.data)
            if m["message_type"] == "set_task":
                seen["task"] = m
                await asyncio.sleep(0.3)
                ready = True
                await ws.send_str(json.dumps({"message_type": "task_status", "data": {"task_status": "running"}}))
            elif m["message_type"] == "input_audio_data":
                seen["audio" if ready else "audio_before_ready"] += 1
                if seen["audio"] == 3:
                    await ws.send_str(json.dumps({"message_type": "translated_transcription", "data": {"transcription": {"text": "Guten Tag"}}}))
                    await ws.send_str(json.dumps({"message_type": "output_audio_data", "data": {"data": base64.b64encode(b"\x05\x00" * 2400).decode()}}))
            elif m["message_type"] == "end_task":
                seen["end"] = True
                break
        return ws

    app = web.Application()
    app.router.add_get("/stream", service)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]
    feed, out, texts, stop, ready = asyncio.Queue(), bytearray(), [], threading.Event(), []

    async def pump():
        for _ in range(12):
            await feed.put(b"\x00\x00" * 2400)
            await asyncio.sleep(0.05)

    def sink(pcm):
        out.extend(pcm)
        stop.set()  # la voix est arrivée : l'utilisateur raccroche

    pump_task = asyncio.create_task(pump())
    outcome = await V.run({"wsUrl": f"ws://127.0.0.1:{port}/stream", "token": "tok"}, "fr", "de", "default_high", stop,
                          on_text=lambda kind, text: texts.append((kind, text)), on_ready=lambda: ready.append(1), feed=feed, sink=sink)
    await pump_task
    await asyncio.sleep(0.2)
    await runner.cleanup()
    assert outcome == "stopped", outcome
    assert seen["task"]["data"]["pipeline"]["translations"][0]["speech_generation"]["voice_id"] == "default_high"
    assert seen["audio_before_ready"] == 0, "le micro a été envoyé avant que le service soit prêt"
    assert seen["audio"] >= 3 and len(out) == 4800 and texts == [("heard", "Guten Tag")] and ready == [1]
    assert seen["end"], "l'arrêt n'a pas fermé la traduction"


if __name__ == "__main__":
    for t in (test_settings, test_languages_match_site, test_audio_formats, test_messages):
        t()
        print("OK", t.__name__)
    asyncio.run(loop_test())
    print("OK loop_test")
