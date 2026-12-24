"""Essai de la liaison Swap Live (weechat_vidu) avec caméra virtuelle simulée.

Sans option : boucle locale, aucun service extérieur, aucun crédit. Une fausse fenêtre et un faux
service de contrôle remplacent le navigateur et le fournisseur.
    python desktop/engine/tests/test_vidu_live.py
Avec --real FICHIER : vraie session (JSON remis par le site), vrai navigateur, crédits réels.

Règles vérifiées : le débit (on_live) ne démarre qu'après une image réellement envoyée à la caméra
virtuelle ; il ne démarre jamais si l'avatar n'arrive pas ; l'arrêt envoie bien le raccrochage.
"""
import asyncio, json, os, sys, threading, time, types
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "desktop", "engine"))


class FakeVcam:
    def __init__(self):
        self.frames = []

    def send(self, img):
        self.frames.append(img.shape)
        if os.environ.get("WEECHAT_SAVE_FRAME") and len(self.frames) % 20 == 0:
            import cv2
            cv2.imwrite(os.environ["WEECHAT_SAVE_FRAME"], cv2.cvtColor(img, cv2.COLOR_RGB2BGR))

    def close(self):
        pass


swap = types.ModuleType("weechat_swap")
swap.vcam = None
def _open_vcam(w, h, log):
    swap.vcam = FakeVcam()
    return swap.vcam
swap.open_vcam = _open_vcam
swap.open_camera = lambda camera, log: (None, 0)
sys.modules["weechat_swap"] = swap

import aiohttp, cv2
from aiohttp import web
import weechat_vidu

LIVE = {"liveId": "42", "connId": "wc-test", "clientSecret": "secret", "renderUid": "render",
        "rtc": {"appId": "a", "channelId": "c", "userId": "u", "token": "t", "expiresAt": 0}}


async def local(send_frames, not_ready=1, resolution="720p", orientation="landscape"):
    """Fausse fenêtre + faux service. Retourne (résultat ou erreur, on_live appelé ?, images, signaux reçus par le service)."""
    seen, lived, logs, mine = [], [], [], []

    async def control(request):
        ws = web.WebSocketResponse()
        await ws.prepare(request)
        tries = 0
        async for msg in ws:
            m = json.loads(msg.data)
            seen.append(m["type"])
            if m["type"] == 1:
                tries += 1
                ok = tries > not_ready
                await ws.send_json({"type": 2, "payload": {"conn_init_ack": {"success": ok, "error_code": "" if ok else "NOT_READY"}}})
            if m["type"] == 5:
                break
        return ws

    app = web.Application()
    app.add_routes([web.get("/control", control)])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    weechat_vidu.CONTROL_URL = f"ws://127.0.0.1:{site._server.sockets[0].getsockname()[1]}/control"
    stop = threading.Event()
    jpeg = cv2.imencode(".jpg", np.random.randint(0, 255, (540, 960, 3), np.uint8))[1].tobytes()

    async def fake_page(url):
        async with aiohttp.ClientSession() as http, http.ws_connect(url.replace("http://", "ws://") + "bridge") as ws:
            await ws.send_json({"type": "hello"})
            async for msg in ws:
                m = json.loads(msg.data)
                if m["type"] == "config":
                    assert m["renderUid"] == "render" and m["rtc"]["token"] == "t"
                    # Preserve source pixels before portrait cropping; do not first shrink the horizontal image to 720 wide.
                    expected = 1920 if resolution == "1080p" else 1280
                    assert m["outputWidth"] == expected
                    await ws.send_json({"type": "camera_ok", "label": "test"})
                elif m["type"] == "join":
                    await ws.send_bytes(b"\x01" + jpeg)   # vraie webcam : retour privé
                    await asyncio.sleep(0.1)
                    if not send_frames:
                        continue
                    for i in range(12):
                        await ws.send_bytes(jpeg)
                        if i < 3:   # mesures de la liaison : une connexion lente, confirmée par la 2e mesure
                            await ws.send_json({"type": "stats", "up": {"fps": 29, "limit": "bandwidth"}, "down": {"fps": 16}, "rtt": 520})
                        await asyncio.sleep(0.3 if i < 4 else 0.03)
                    stop.set()
                elif m["type"] == "leave":
                    return

    class Proc:
        pid = 0
        def poll(self):
            return 0

    def launch(url, extra=()):
        asyncio.ensure_future(fake_page(url))
        return Proc()

    weechat_vidu.launch = launch
    swap.vcam = None
    try:
        out = await weechat_vidu.run(LIVE, log=logs.append, stop=stop, on_live=lambda: lived.append(len(swap.vcam.frames)),
                                     on_local=lambda img: mine.append((img.shape, swap.vcam is None, len(lived))), resolution=resolution,
                                     layout=lambda: (orientation, None), fill=lambda: True)
    except RuntimeError as exc:
        out = exc
    await asyncio.sleep(0.2)
    await runner.cleanup()
    local.logs = logs
    return out, lived, (swap.vcam.frames if swap.vcam else []), seen, mine


async def offline():
    out, lived, frames, seen, mine = await local(send_frames=True)
    assert out == "stopped", out
    assert mine == [((540, 960, 3), True, 0)], f"la vraie webcam doit rester dans le logiciel, sans caméra virtuelle ni débit : {mine}"
    assert lived == [1], f"le débit doit démarrer une fois, après la 1re image envoyée à la caméra : {lived}"
    assert len(frames) == 12 and frames[0] == (720, 1280, 3), frames[:2]
    assert seen[:2] == [1, 1] and seen[-1] == 5, f"« pas encore prêt » doit être redemandé, puis raccrochage : {seen}"
    slow = [m for m in local.logs if m.startswith("Fluidité")]
    assert len(slow) == 1 and "connexion Internet est lente" in slow[0] and "520 ms" in slow[0], f"une seule annonce, la vraie cause : {slow}"
    d = weechat_vidu.diagnose
    assert d({"up": {"fps": 30, "limit": "cpu"}, "down": {"fps": 16}})[0] == "pc"
    assert d({"up": {"fps": 9, "limit": "none"}, "down": {"fps": 16}, "rtt": 90})[0] == "cam"
    assert d({"up": {"fps": 30, "limit": "none"}, "down": {"fps": 8}, "rtt": 90})[0] == "service"
    # Le service envoie bien mais ce PC n'affiche pas tout : c'est le PC qui freine, pas « fluidité correcte ».
    code, text = d({"up": {"fps": 30, "limit": "none"}, "down": {"fps": 25}, "rtt": 150, "shown": 9.0})
    assert code == "pc" and "25" in text and "9" in text
    assert d({"up": {"fps": 30, "limit": "none"}, "down": {"fps": 25}, "rtt": 150, "shown": 24.0})[0] == "ok"
    assert d({"up": {"fps": 30, "limit": "none"}, "down": {"fps": 16}, "rtt": 90})[0] == "ok"
    assert d({"up": {}, "down": {}})[0] is None, "sans mesure, aucune conclusion"
    assert weechat_vidu.SEND_PROFILE["width"] * weechat_vidu.SEND_PROFILE["height"] < 1280 * 720 and weechat_vidu.SEND_PROFILE["frameRate"] >= 25
    print("OK  avatar reçu : 12 images dans la caméra, débit démarré après la 1re, raccrochage envoyé")

    out, lived, frames, seen, mine = await local(send_frames=True, not_ready=0, resolution="1080p")
    assert out == "stopped" and lived == [1] and frames[0] == (1080, 1920, 3), (out, lived, frames[:1])
    assert any("ne crée pas de détails" in line for line in local.logs), local.logs
    print("OK  Full HD : sortie 1920×1080, première image requise avant débit, flux plus petit signalé")

    for resolution, shape in (("720p", (1280, 720, 3)), ("1080p", (1920, 1080, 3))):
        out, lived, frames, seen, mine = await local(send_frames=True, not_ready=0, resolution=resolution, orientation="portrait")
        assert out == "stopped" and lived == [1] and frames and set(frames) == {shape}, (out, lived, frames[:1])
        assert seen[-1] == 5 and mine[0][1:], "private webcam must not start billing"
    print("OK  Portrait : flux vertical HD/Full HD, un seul démarrage de compteur, arrêt inchangé")

    weechat_vidu.FIRST_FRAME_TIMEOUT = 1.5
    out, lived, frames, seen, mine = await local(send_frames=False, not_ready=0)
    assert len(mine) == 1, "le retour webcam seul ne doit ni débiter ni maintenir l'appel"
    assert isinstance(out, RuntimeError) and "Aucun point" in str(out), out
    assert lived == [] and frames == [], "aucune image : aucun débit"
    assert seen[-1] == 5, f"le raccrochage doit partir même en cas d'échec : {seen}"
    print("OK  aucune image d'avatar : appel arrêté, aucun débit, raccrochage envoyé")


async def real(path, seconds=int(os.environ.get("WEECHAT_TEST_SECONDS", "12"))):
    live = json.load(open(path))
    stop, lived, t0, logs = threading.Event(), [], time.time(), []
    def on_live():
        lived.append(time.time() - t0)
        threading.Timer(seconds, stop.set).start()
    def log(m):
        logs.append(m); print(f"[{time.time() - t0:5.1f}s] {m}")
    extra = [a for a in os.environ.get("WEECHAT_BROWSER_ARGS", "").split("|") if a]
    try:
        out = await weechat_vidu.run(live, log=log, stop=stop, on_live=on_live, browser_args=extra)
    except RuntimeError as exc:
        out = exc
    frames = swap.vcam.frames if swap.vcam else []
    print("résultat :", out, "| première image après", [round(x, 1) for x in lived], "s |", len(frames), "images |",
          round(len(frames) / seconds, 1) if lived else 0, "images/s")


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--real":
        asyncio.run(real(sys.argv[2]))
    else:
        asyncio.run(offline())
