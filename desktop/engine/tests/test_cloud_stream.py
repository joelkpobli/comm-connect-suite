"""Essai en boucle locale de la liaison vidéo : vrai serveur (moteur de test), vrai client,
webcam et caméra virtuelle simulées. Lancer : python desktop/engine/tests/test_cloud_stream.py

Règle vérifiée : le débit (on_live) ne démarre qu'après une image réellement envoyée
à la caméra virtuelle, et jamais si la connexion ou l'avatar échoue.
"""
import asyncio, os, sys, threading, time, types
import numpy as np
from aiohttp import web

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path[:0] = [os.path.join(ROOT, "desktop", "engine"), os.path.join(ROOT, "cloud", "gateway")]


class FakeCam:
    def read(self):
        time.sleep(0.02)
        return True, np.random.randint(0, 255, (480, 640, 3), np.uint8)

    def release(self):
        pass


class FakeVcam:
    def __init__(self):
        self.frames = []

    def send(self, img):
        self.frames.append(img.shape)

    def close(self):
        pass


swap = types.ModuleType("weechat_swap")
swap.vcam = None
swap.vcam_available = True
swap.open_camera = lambda camera, log: (FakeCam(), 0)


def _open_vcam(w, h, log):
    swap.vcam = FakeVcam() if swap.vcam_available else None
    return swap.vcam


swap.open_vcam = _open_vcam
sys.modules["weechat_swap"] = swap
import server, weechat_cloud  # noqa: E402


class Hang:
    name = "hang"

    def session(self, *_):
        return self

    def process(self, bgr):
        time.sleep(5)
        return bgr


async def call(url, token="good", seconds=1.5):
    stop, live, logs = threading.Event(), [], []
    threading.Timer(seconds, stop.set).start()
    error = None
    try:
        await weechat_cloud.run(url, token, log=logs.append, stop=stop, on_live=lambda: live.append(len(swap.vcam.frames)))
    except RuntimeError as e:
        error = str(e)
    return live, error


async def scenario():
    async def verify(token):
        return "user-1" if token == "good" else None
    server.verify_user = verify
    server.ENGINE = server.Engine("passthrough")
    runner = web.AppRunner(server.make_app())
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    url = "http://127.0.0.1:%d" % site._server.sockets[0].getsockname()[1]

    live, error = await call(url)
    assert error is None, error
    assert live == [1], "le débit doit démarrer une seule fois, après la première image envoyée : %r" % live
    assert set(swap.vcam.frames) == {(540, 960, 3)}, "la caméra virtuelle doit recevoir un format standard"
    assert len(swap.vcam.frames) > 5, "trop peu d'images reçues : %d" % len(swap.vcam.frames)
    await asyncio.sleep(0.5)
    assert not server.sessions, "la session doit être libérée à l'arrêt"
    print("ok flux : %d images en 1,5 s, débit démarré après l'image n°1" % len(swap.vcam.frames))

    live, error = await call(url, token="bad")
    assert live == [] and error and "Aucun point" in error, (live, error)
    print("ok compte refusé : aucun débit —", error)

    swap.vcam_available = False
    live, error = await call(url)
    assert live == [] and error and "Weechat Camera" in error and "Aucun point" in error, (live, error)
    swap.vcam_available = True
    print("ok caméra virtuelle absente : aucun débit")

    server.ENGINE = Hang()
    weechat_cloud.FIRST_FRAME_TIMEOUT = 1
    live, error = await call(url, seconds=4)
    assert live == [] and error and "Aucune image" in error and "Aucun point" in error, (live, error)
    print("ok serveur muet : aucun débit —", error)

    live, error = await call(url.replace(url.rsplit(":", 1)[1], "9"), seconds=3)
    assert live == [] and error and "Aucun point" in error, (live, error)
    print("ok serveur injoignable : aucun débit")
    await runner.cleanup()


def test_cloud_stream():
    asyncio.run(scenario())


if __name__ == "__main__":
    test_cloud_stream()
    print("TOUT OK")
