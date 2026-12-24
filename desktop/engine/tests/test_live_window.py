"""Essai de la fenêtre « Weechat Live » dans un vrai navigateur, sans service extérieur ni crédit.

Le service d'avatar et les webcams sont simulés dans la page ; tout le reste est le vrai code : la fenêtre lancée avec ses
vraies options, le relais des images vers le logiciel et le choix de la webcam.
    WEECHAT_BROWSER=/chemin/vers/chrome xvfb-run -a python desktop/engine/tests/test_live_window.py

Règles vérifiées :
- les images d'avatar arrivent au rythme où elles sont reçues, pas à une image par seconde (fenêtre recouverte ou réduite) ;
- la webcam ouverte est celle de l'ordinateur, jamais un téléphone proposé par Windows, et celle nommée par Weechat passe d'abord ;
- seule l'image la plus récente est affichée : aucune file d'attente, donc aucun retard qui s'accumule ;
- les images d'un appel reçu (I420) arrivent sans recompression, toutes, avec leurs couleurs.
"""
import asyncio, os, sys, threading, time, types
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


class FakeVcam:
    def __init__(self):
        self.times, self.shapes, self.delay, self.pixel = [], [], 0, None
    def send(self, img):
        time.sleep(self.delay)
        self.times.append(time.time())
        self.shapes.append(img.shape)
        self.pixel = img[10, 10].tolist()
    def close(self):
        pass


swap = types.ModuleType("weechat_swap")
swap.vcam, swap.delay = None, 0
def _open_vcam(w, h, log):
    swap.vcam = FakeVcam()
    swap.vcam.delay = swap.delay
    return swap.vcam
swap.open_vcam = _open_vcam
sys.modules["weechat_swap"] = swap

import aiohttp
from aiohttp import web
import weechat_vidu

SDK = '<script src="https://g.alicdn.com/apsara-media-box/imp-web-rtc/7.1.9/aliyun-rtc-sdk.js"></script>'
STUB = r"""<script>
// Simulated webcams (a phone first, as Windows 11 lists it) and a simulated avatar service sending 25 pictures a second.
const CAMS = [
  { kind: "videoinput", deviceId: "phone", label: "Galaxy A14 (Lien avec Windows)" },
  { kind: "videoinput", deviceId: "virtual", label: "Weechat Camera" },
  { kind: "videoinput", deviceId: "usb", label: "Logitech C920 (046d:082d)" },
  { kind: "videoinput", deviceId: "pc", label: "HP TrueVision HD Camera (04f2:b6be)" },
];
function moving(w, h, label) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); let n = 0;
  const clock = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 40)"])));
  clock.onmessage = () => { x.fillStyle = `hsl(${n++ % 360} 80% 50%)`; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; x.fillRect((n * 7) % w, 0, 40, h); };
  const stream = c.captureStream(25);
  if (label) Object.defineProperty(stream.getVideoTracks()[0], "label", { value: label });
  return stream;
}
navigator.mediaDevices.enumerateDevices = async () => CAMS;
navigator.mediaDevices.getUserMedia = async (c) => {
  const id = c.video && c.video.deviceId ? c.video.deviceId.exact : CAMS[0].deviceId;
  return moving(640, 360, CAMS.find((d) => d.deviceId === id).label);
};
const RAW = false;
function decoded(w, h) {   // pictures like a received call: I420 pixels, HD colours
  const gen = new MediaStreamTrackGenerator({ kind: "video" }), writer = gen.writable.getWriter();
  const buf = new Uint8Array(w * h * 3 / 2); let n = 0;
  buf.fill(129, 0, w * h); buf.fill(105, w * h, w * h * 5 / 4); buf.fill(160, w * h * 5 / 4);
  const clock = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 40)"])));
  clock.onmessage = () => writer.write(new VideoFrame(buf, { format: "I420", codedWidth: w, codedHeight: h, timestamp: n++ * 40000,
    colorSpace: { matrix: "bt709", primaries: "bt709", transfer: "bt709", fullRange: false } }));
  return new MediaStream([gen]);
}
const handlers = {};
const fake = {
  on: (name, cb) => { handlers[name] = cb; },
  joinChannel: async () => {},
  publishLocalVideoStream: async () => { setTimeout(() => handlers.videoSubscribeStateChanged("render", 0, 3), 200); },
  setRemoteViewConfig: (video) => { setTimeout(() => { video.srcObject = RAW ? decoded(1280, 720) : moving(960, 540); }, 300); },
};
window.AliRtcEngine = { isSupported: async () => ({ support: true }), setLogLevel() {}, getInstance: () => fake };
</script>"""
LIVE = {"liveId": "42", "connId": "wc-test", "clientSecret": "secret", "renderUid": "render",
        "rtc": {"appId": "a", "channelId": "c", "userId": "u", "token": "t", "expiresAt": 0}}


PAGE = weechat_vidu.PAGE


async def call(seconds, camera_name="", delay=0, resolution="720p", raw=False):
    """Un appel complet avec le vrai navigateur ; retourne (journal, instants des images d'avatar, instants du retour webcam)."""
    async def control(request):
        ws = web.WebSocketResponse()
        await ws.prepare(request)
        async for msg in ws:
            if msg.json()["type"] == 1:
                await ws.send_json({"type": 2, "payload": {"conn_init_ack": {"success": True}}})
        return ws

    app = web.Application()
    app.add_routes([web.get("/control", control)])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    weechat_vidu.CONTROL_URL = f"ws://127.0.0.1:{site._server.sockets[0].getsockname()[1]}/control"
    assert SDK in PAGE, "la page ne charge plus la liaison attendue"
    weechat_vidu.PAGE = PAGE.replace(SDK, STUB.replace("const RAW = false", "const RAW = true") if raw else STUB)
    swap.vcam, swap.delay = None, delay
    stop, logs, mine = threading.Event(), [], []
    try:
        out = await weechat_vidu.run(LIVE, log=logs.append, stop=stop, camera_name=camera_name,
                                     on_live=lambda: threading.Timer(seconds, stop.set).start(), resolution=resolution,
                                     on_local=lambda img: mine.append(time.time()),
                                     browser_args=("--no-sandbox",) if sys.platform != "win32" else ())
    finally:
        await runner.cleanup()
    assert out == "stopped", (out, logs)
    return logs, (swap.vcam.times if swap.vcam else []), mine


def rate(times, seconds):
    return len(times) / seconds


async def main():
    if not weechat_vidu.find_browser():
        print("IGNORÉ  aucun navigateur : définissez WEECHAT_BROWSER")
        return
    logs, frames, mine = await call(6)
    used = [m for m in logs if m.startswith("Webcam utilisée")]
    assert used and "HP TrueVision" in used[0], f"la webcam de l'ordinateur doit être ouverte, pas le téléphone : {used}"
    assert rate(frames, 6) >= 15, f"l'avatar doit suivre en continu, reçu {rate(frames, 6):.1f} images/s"
    assert rate(mine, 6) >= 5, f"le retour de la vraie webcam doit rester fluide, reçu {rate(mine, 6):.1f} images/s"
    gaps = np.diff(frames)
    assert gaps.max() < 0.5, f"aucun trou dans le flux : {gaps.max():.2f} s"
    print(f"OK  fenêtre réelle : {rate(frames, 6):.1f} images/s d'avatar, {rate(mine, 6):.1f} images/s de retour webcam, webcam du PC ouverte")

    assert swap.vcam.shapes and set(swap.vcam.shapes) == {(720, 1280, 3)}, swap.vcam.shapes
    logs, frames, mine = await call(2, camera_name="Logitech C920", resolution="1080p")
    used = [m for m in logs if m.startswith("Webcam utilisée")]
    assert used and "Logitech C920" in used[0], f"la webcam choisie dans Weechat passe avant toute autre : {used}"
    assert swap.vcam.shapes and set(swap.vcam.shapes) == {(1080, 1920, 3)}, swap.vcam.shapes
    print("OK  webcam nommée par Weechat : c’est elle qui est ouverte ; sortie caméra Full HD")

    logs, frames, mine = await call(4, raw=True)
    assert rate(frames, 4) >= 20, f"les images reçues doivent toutes passer, reçu {rate(frames, 4):.1f} images/s"
    assert rate(mine, 4) >= 5, f"les grandes images d'avatar ne doivent pas figer le retour webcam : {rate(mine, 4):.1f} images/s"
    # Y=129, U=105, V=160 en BT.709 vaut R=189, V=119, B=83.
    assert all(abs(a - b) <= 3 for a, b in zip(swap.vcam.pixel, (189, 119, 83))), swap.vcam.pixel
    print(f"OK  pixels d'origine : {rate(frames, 4):.1f} images/s, couleurs justes, retour webcam fluide")

    # Un PC lent (0,2 s par image) : on affiche moins d'images, mais toujours la plus récente — rien ne s'empile.
    logs, frames, mine = await call(4, delay=0.2)
    assert 3 <= rate(frames, 4) <= 8, f"un PC lent doit sauter des images, pas les mettre en file : {rate(frames, 4):.1f} images/s"
    print(f"OK  PC lent : {rate(frames, 4):.1f} images/s affichées, aucune file d'attente")


if __name__ == "__main__":
    asyncio.run(main())
