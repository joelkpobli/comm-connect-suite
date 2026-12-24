"""Weechat Swap Live — webcam → service vidéo temps réel → Weechat Camera.

Le site ouvre la session (la clé du service ne quitte jamais le serveur) et ne remet au
logiciel que les accès de courte durée de son propre appel. La liaison vidéo passe par une
petite fenêtre « Weechat Live » (Edge ou Chrome, déjà présents sur Windows) : elle envoie la
webcam et renvoie ici les images de l'avatar, qui partent dans Weechat Camera.

`on_live` est appelé une seule fois, quand la première image d'avatar est réellement envoyée
à Weechat Camera : c'est le seul moment où le débit des points peut démarrer.
"""
import asyncio, json, os, secrets, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode

import aiohttp, cv2, numpy as np
from aiohttp import web

import weechat_swap
from weechat_cloud import CAMERA_SIZES, NOT_BILLED, decode_picture, output_size, present, steady

CONTROL_URL = "wss://api.vidu.com/live/ws/live/connect"
PAGE_TIMEOUT = 45         # ouverture de la fenêtre + webcam
ACK_TIMEOUT = 120         # préparation de l'avatar côté service
FIRST_FRAME_TIMEOUT = 60
STALL_TIMEOUT = 20        # plus aucune image reçue en cours d'appel
STEADY_WITHIN = 0.25     # secondes : au-delà, l'image précédente est trop vieille pour stabiliser la suivante
LOCAL_MARK = b"\x01"      # préfixe des images de la vraie webcam (retour privé dans le logiciel)
# Envoi léger de la webcam pour préserver la réactivité ; indépendant de la résolution de sortie S3.
# Ne pas augmenter ce profil sans mesure dans un vrai appel.
SEND_PROFILE = {"width": 640, "height": 360, "frameRate": 30, "bitrate": 800}
PAGE_ERRORS = {
    "camera_denied": "Accès à la webcam refusé : autorisez la caméra dans les réglages Windows.",
    "camera_busy": "La webcam est utilisée par une autre application : fermez-la puis réessayez.",
    "camera_missing": "Aucune webcam détectée.",
    "sdk": "La liaison vidéo n'a pas pu se charger : vérifiez votre connexion Internet.",
    "join": "La liaison vidéo n'a pas pu s'établir : vérifiez votre connexion Internet ou votre pare-feu.",
    "browser": "Microsoft Edge ou Google Chrome est trop ancien pour le Swap Live : mettez-le à jour puis relancez.",
}
BROWSER_FLAGS = [
    "--no-first-run", "--no-default-browser-check", "--disable-background-mode", "--disable-sync",
    "--use-fake-ui-for-media-stream",                 # la webcam est déjà autorisée dans Weechat : pas de seconde question
    "--autoplay-policy=no-user-gesture-required",
    # la fenêtre peut être recouverte ou réduite pendant l'appel sans ralentir l'avatar
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion",
    "--window-size=440,470",
]


def find_browser():
    forced = os.environ.get("WEECHAT_BROWSER")
    if forced and os.path.exists(forced):
        return forced
    roots = [os.environ.get(k) for k in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA")]
    for sub in (r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe"):
        for root in roots:
            if root and os.path.exists(os.path.join(root, sub)):
                return os.path.join(root, sub)
    for name in ("msedge", "chrome", "chromium", "google-chrome"):
        found = shutil.which(name)
        if found:
            return found
    return None


def profile_dir():
    base = os.environ.get("APPDATA") or os.path.expanduser("~/.config")
    path = os.path.join(base, "Weechat", "live-window")
    os.makedirs(path, exist_ok=True)
    return path


def launch(url, extra=()):
    exe = find_browser()
    if not exe:
        raise RuntimeError("Microsoft Edge ou Google Chrome est nécessaire pour le Swap Live : installez l'un des deux." + NOT_BILLED)
    return subprocess.Popen([exe, f"--app={url}", f"--user-data-dir={profile_dir()}", *BROWSER_FLAGS, *extra],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def close_browser(proc):
    if proc is None or proc.poll() is not None:
        return
    try:
        if sys.platform == "win32":
            subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True, timeout=10,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        else:
            proc.terminate()
    except Exception:
        pass


def diagnose(stats):
    """(code, phrase) : ce qui limite la fluidité d'après les mesures de la liaison — des chiffres seulement, aucune image."""
    up, down = stats.get("up") or {}, stats.get("down") or {}
    sent, got, rtt, loss = up.get("fps"), down.get("fps"), stats.get("rtt"), stats.get("loss") or 0
    if up.get("limit") == "cpu":
        return "pc", "Fluidité : ce PC est saturé et ralentit l'envoi de la webcam. Fermez les autres applications et onglets pendant l'appel."
    if up.get("limit") == "bandwidth" or loss > 5 or (rtt or 0) > 400:
        detail = f" (aller-retour {rtt:.0f} ms)" if rtt else ""
        return "net", (f"Fluidité : votre connexion Internet est lente en envoi{detail}, l'avatar réagit donc en retard. "
                       "Rapprochez-vous du Wi-Fi ou branchez un câble, et coupez les téléchargements.")
    if sent is not None and sent < 15:
        return "cam", (f"Fluidité : votre webcam ne fournit que {sent:.0f} images/s. "
                       "Éclairez votre visage : une webcam ralentit dans la pénombre.")
    if got is not None and got < 12:
        return "service", f"Fluidité : le service d'avatar ne renvoie que {got:.0f} images/s en ce moment, votre connexion et votre webcam sont correctes."
    shown = stats.get("shown")
    if got is not None and shown and shown < got * 0.7:
        return "pc", (f"Fluidité : le service envoie {got:.0f} images/s mais ce PC n'en affiche que {shown:.0f}. "
                      "Fermez les enregistreurs d'écran et les autres applications, et restez en HD · 720p.")
    if sent is None or got is None:
        return None, ""
    return "ok", f"Fluidité correcte : webcam {sent:.0f} images/s, avatar {got:.0f} images/s" + (f", réseau {rtt:.0f} ms." if rtt else ".")


def signal(live, seq, payload, kind):
    return {"type": kind, "live_id": str(live["liveId"]), "conn_id": live["connId"], "seq_id": seq, "payload": payload}


async def run(live, camera="auto", log=print, stop=None, on_frame=None, on_live=None, browser_args=(), fill=None, layout=None, on_local=None,
              camera_name="", smooth=None, resolution="720p"):
    """`camera_name` : nom Windows de la webcam vérifiée dans Weechat, la seule que la fenêtre doit ouvrir.
    Retourne « stopped » (arrêt demandé) ou « ended » (appel terminé par le service après avoir fonctionné)."""
    orientation, background = layout() if layout else ("landscape", None)
    camera_size = output_size(CAMERA_SIZES[resolution], orientation)
    source_size = None
    stopped = lambda: bool(stop and stop.is_set())
    nonce = secrets.token_urlsafe(18)
    events = asyncio.Queue()
    state = {"bridge": None, "live": False, "last": time.time(), "vcam": None, "fps": 0.0, "prev": time.time(), "error": None,
             "verdict": None, "said": None, "next": None, "shown": None}
    fresh = asyncio.Event()
    painter = ThreadPoolExecutor(max_workers=1)   # une seule file : Weechat Camera est toujours servie par le même fil

    async def feed():
        """Seule l'image d'avatar la plus récente est affichée : une image en retard est abandonnée, jamais mise en file,
        sinon le retard s'accumule et l'avatar suit les gestes de plus en plus tard."""
        loop = asyncio.get_running_loop()
        while True:
            await fresh.wait()
            fresh.clear()
            jpeg, state["next"] = state["next"], None
            if jpeg is not None:
                await loop.run_in_executor(painter, show, jpeg)

    def measured(stats):
        """Annonce ce qui limite la fluidité, une fois confirmé par deux mesures de suite, et seulement quand cela change."""
        code, text = diagnose(dict(stats, shown=state["fps"]))
        confirmed, state["verdict"] = code == state["verdict"], code
        if code and confirmed and code != state["said"]:
            state["said"] = code
            log(text)

    def show(jpeg):
        nonlocal source_size
        bgr = decode_picture(jpeg)
        if bgr is None:
            return
        if source_size is None:
            source_size = (bgr.shape[1], bgr.shape[0])
            log(f"Image reçue : {source_size[0]}×{source_size[1]} ; Weechat Camera : {camera_size[0]}×{camera_size[1]}.")
            if source_size[0] < camera_size[0] or source_size[1] < camera_size[1]:
                log("Le flux reçu est plus petit que la sortie choisie : l’agrandissement ne crée pas de détails supplémentaires.")
        if state["vcam"] is None:
            state["vcam"] = weechat_swap.open_vcam(camera_size[0], camera_size[1], log)
            if state["vcam"] is None:
                state["error"] = "Weechat Camera est introuvable sur ce PC : réinstallez Weechat." + NOT_BILLED
                return
        bgr = present(bgr, camera_size, orientation, bool(fill and fill()), background)
        now = time.time()
        # Après une coupure, on repart de l'image neuve : stabiliser avec une vieille image ferait traîner l'avatar.
        if smooth and smooth() and now - state["prev"] < STEADY_WITHIN:
            bgr = steady(state["shown"], bgr)
        state["shown"] = bgr
        state["vcam"].send(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        gap = max(now - state["prev"], 1e-3)
        state["fps"] = 0.9 * state["fps"] + 0.1 / gap if state["fps"] else 1 / gap
        state["prev"] = state["last"] = now
        if not state["live"]:
            state["live"] = True
            log("Avatar en direct dans Weechat Camera : vous pouvez lancer votre appel.")
            if on_live:
                on_live()
        if on_frame:
            on_frame(bgr, state["fps"])

    def local(jpeg):
        """Retour de la vraie webcam : affiché dans le logiciel seulement, jamais envoyé à Weechat Camera ni compté comme image d'avatar."""
        if not on_local:
            return
        bgr = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
        if bgr is not None:
            on_local(cv2.flip(bgr, 1))

    async def page(_request):
        return web.Response(text=PAGE, content_type="text/html", headers={"Cache-Control": "no-store"})

    async def bridge(request):
        if state["bridge"] is not None:
            return web.Response(status=409)
        ws = web.WebSocketResponse(max_msg_size=8 * 1024 * 1024, heartbeat=15)
        await ws.prepare(request)
        state["bridge"] = ws
        try:
            async for msg in ws:
                if msg.type == aiohttp.WSMsgType.BINARY:
                    if msg.data[:1] == LOCAL_MARK:   # une image d'avatar commence par 0x02 (pixels bruts) ou 0xFF (JPEG)
                        local(msg.data[1:])
                        continue
                    state["next"] = msg.data
                    fresh.set()
                elif msg.type == aiohttp.WSMsgType.TEXT:
                    await events.put(json.loads(msg.data))
        finally:
            await events.put({"type": "closed"})
        return ws

    async def expect(kind, limit, what):
        """Attend un message précis de la fenêtre ; toute erreur ou fermeture arrête le démarrage."""
        end = time.time() + limit
        while time.time() < end:
            if stopped():
                return None
            try:
                ev = await asyncio.wait_for(events.get(), 0.3)
            except asyncio.TimeoutError:
                continue
            if ev.get("type") == kind:
                return ev
            if ev.get("type") == "error":
                raise RuntimeError(PAGE_ERRORS.get(ev.get("code"), PAGE_ERRORS["join"]) + NOT_BILLED)
            if ev.get("type") == "closed":
                raise RuntimeError("La fenêtre Weechat Live a été fermée : appel annulé." + NOT_BILLED)
        raise RuntimeError(what + NOT_BILLED)

    app = web.Application()
    app.add_routes([web.get(f"/{nonce}/", page), web.get(f"/{nonce}/bridge", bridge)])
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]
    proc, control, outcome = None, None, "stopped"
    feeder = asyncio.ensure_future(feed())
    try:
        log("Ouverture de la liaison vidéo…")
        proc = launch(f"http://127.0.0.1:{port}/{nonce}/", browser_args)
        if await expect("hello", PAGE_TIMEOUT, "La fenêtre Weechat Live ne s'est pas ouverte.") is None:
            return outcome
        await state["bridge"].send_json({"type": "config", "rtc": live["rtc"], "renderUid": live["renderUid"], "camera": str(camera), "cameraName": camera_name or "",
                                            "send": SEND_PROFILE, "outputWidth": max(camera_size)})
        opened = await expect("camera_ok", PAGE_TIMEOUT, "La webcam n'a pas démarré dans la fenêtre Weechat Live.")
        if opened is None:
            return outcome
        if opened.get("label"):
            log(f"Webcam utilisée pour l'appel : {opened['label']}")
        log("Préparation de votre avatar…")
        async with aiohttp.ClientSession(headers={"User-Agent": "Weechat/1.0"}) as http:
            query = urlencode({"live_id": live["liveId"], "conn_id": live["connId"], "client_secret": live["clientSecret"]})
            try:
                control = await asyncio.wait_for(http.ws_connect(f"{CONTROL_URL}?{query}", heartbeat=20), 30)
            except (aiohttp.ClientError, asyncio.TimeoutError):
                raise RuntimeError("Le service vidéo ne répond pas. Réessayez dans une minute." + NOT_BILLED)
            seq = 1
            try:
                # 1) le service prépare l'avatar ; « NOT_READY » = pas encore prêt, on redemande
                end, acked = time.time() + ACK_TIMEOUT, False
                await control.send_json(signal(live, seq, {"conn_init": {"version": 1}}, 1))
                while not acked and time.time() < end and not stopped():
                    try:
                        msg = await control.receive(timeout=1)
                    except asyncio.TimeoutError:
                        continue
                    if msg.type != aiohttp.WSMsgType.TEXT:
                        if msg.type in (aiohttp.WSMsgType.CLOSED, aiohttp.WSMsgType.CLOSING, aiohttp.WSMsgType.ERROR):
                            raise RuntimeError("Le service vidéo a refusé l'appel." + NOT_BILLED)
                        continue
                    ack = (json.loads(msg.data).get("payload") or {}).get("conn_init_ack")
                    if not ack:
                        continue
                    if ack.get("success"):
                        acked = True
                    elif ack.get("error_code") == "NOT_READY":
                        await asyncio.sleep(2)
                        seq += 1
                        await control.send_json(signal(live, seq, {"conn_init": {"version": 1}}, 1))
                    else:
                        raise RuntimeError("Le service vidéo n'a pas pu préparer l'avatar. Réessayez." + NOT_BILLED)
                if stopped():
                    return outcome
                if not acked:
                    raise RuntimeError("Le service vidéo met trop de temps à préparer l'avatar. Réessayez." + NOT_BILLED)

                # 2) la fenêtre envoie la webcam et reçoit l'avatar
                await state["bridge"].send_json({"type": "join"})
                state["last"] = time.time()
                while not stopped():
                    if state["error"]:
                        raise RuntimeError(state["error"])
                    limit = STALL_TIMEOUT if state["live"] else FIRST_FRAME_TIMEOUT
                    if time.time() - state["last"] > limit:
                        raise RuntimeError("Le flux vidéo s'est interrompu : appel arrêté, le débit des points est stoppé." if state["live"]
                                           else "Aucune image d'avatar reçue." + NOT_BILLED)
                    try:
                        ev = events.get_nowait()
                    except asyncio.QueueEmpty:
                        ev = None
                    if ev:
                        if ev.get("type") == "stats":
                            measured(ev)
                        if ev.get("type") == "error":
                            raise RuntimeError(PAGE_ERRORS.get(ev.get("code"), PAGE_ERRORS["join"]) + ("" if state["live"] else NOT_BILLED))
                        if ev.get("type") == "closed":
                            raise RuntimeError("La fenêtre Weechat Live a été fermée : appel arrêté" + ("." if state["live"] else "." + NOT_BILLED))
                    try:
                        msg = await control.receive(timeout=0.25)
                    except asyncio.TimeoutError:
                        continue
                    ended = msg.type in (aiohttp.WSMsgType.CLOSED, aiohttp.WSMsgType.CLOSING, aiohttp.WSMsgType.ERROR)
                    if msg.type == aiohttp.WSMsgType.TEXT and json.loads(msg.data).get("type") == 6:
                        ended = True
                    if ended:
                        if not state["live"]:
                            raise RuntimeError("Le service vidéo a mis fin à l'appel avant la première image." + NOT_BILLED)
                        outcome = "ended"
                        break
            finally:
                if not control.closed:
                    try:
                        await control.send_json(signal(live, seq + 100, {"hangup": {"hangup_reason": "user_hangup"}}, 5))
                        await asyncio.sleep(0.3)
                    except Exception:
                        pass
                    await control.close()
        return outcome
    finally:
        try:
            if state["bridge"] is not None and not state["bridge"].closed:
                await state["bridge"].send_json({"type": "leave"})
                await asyncio.sleep(0.3)
        except Exception:
            pass
        close_browser(proc)
        await runner.cleanup()
        feeder.cancel()
        painter.shutdown(wait=True)
        if state["vcam"] is not None:
            try:
                state["vcam"].close()
            except Exception:
                pass


PAGE = r"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Weechat Live</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  html,body{margin:0;height:100%;background:#070B12;color:#E8EEF7;font:14px/1.45 Inter,"Segoe UI",system-ui,sans-serif}
  main{display:flex;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;height:100%}
  h1{margin:0;font-size:15px;font-weight:700;letter-spacing:.2px}h1 b{color:#19B5FE}
  #stage{flex:1;min-height:0;border-radius:12px;background:#0D1420;border:1px solid #1B2738;display:grid;place-items:center;overflow:hidden}
  #stage video{width:100%;height:100%;object-fit:contain;background:#000}
  #status{margin:0;color:#9FB0C6}#status.ok{color:#3DDC97}#status.bad{color:#FF6B6B}
  small{color:#6F8198}
</style>
<script>
// Keeps a handle on the call's connections, only to read their speed figures (frames per second, round trip): no media is touched.
window.weechatLinks = [];
(() => {
  const Native = window.RTCPeerConnection;
  if (!Native) return;
  const Wrapped = function (...args) { const pc = new Native(...args); window.weechatLinks.push(pc); return pc; };
  Wrapped.prototype = Native.prototype;
  Object.setPrototypeOf(Wrapped, Native);
  window.RTCPeerConnection = Wrapped;
})();
</script>
<script src="https://g.alicdn.com/apsara-media-box/imp-web-rtc/7.1.9/aliyun-rtc-sdk.js"></script>
</head><body><main>
  <h1><b>W</b> Weechat Live</h1>
  <div id="stage"><span id="wait">Préparation…</span></div>
  <p id="status">Ouverture…</p>
  <small id="cam"></small>
  <small>Gardez cette fenêtre ouverte pendant l'appel : elle peut être réduite. Pour arrêter, utilisez le bouton « Arrêter » de Weechat.</small>
</main>
<script>
(() => {
  const $ = (id) => document.getElementById(id);
  const say = (text, cls) => { $("status").textContent = text; $("status").className = cls || ""; };
  const ws = new WebSocket(`ws://${location.host}${location.pathname}bridge`);
  ws.binaryType = "arraybuffer";
  const send = (o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const fail = (code, detail) => { console.error(code, detail); say("Liaison interrompue.", "bad"); send({ type: "error", code }); };
  let cfg = null, engine = null, warm = null, pumping = false, deviceId = null, self = null, statsTimer = null;
  const VIRTUAL = /weechat|unity|virtual|virtuel|obs|droidcam|snap|manycam|iriun|epoccam|ivcam|camo\b|\bndi\b|\bir\b|infrared|infrarouge/i;
  const PHONE = /phone|t[ée]l[ée]phone|mobile|android|galaxy|redmi|xiaomi|tecno|infinix|\bitel\b|huawei|\boppo\b|realme|lien avec windows|link to windows|continuity/i;
  const BUILT_IN = /integrated|int[ée]gr[ée]e|built-?in|truevision|facetime|easycamera|hd camera|hd webcam|uvc/i;
  const WIRED = /\([0-9a-f]{4}:[0-9a-f]{4}\)/i;   // a camera physically plugged into the PC carries its hardware number

  // The PC's own webcam, the one checked in Weechat: never a phone that Windows offers as a camera, never a remembered choice.
  function choose(all, name) {
    const wanted = (name || "").trim().toLowerCase();
    const named = wanted && all.find((d) => (d.label || "").toLowerCase().includes(wanted));
    if (named) return named;
    const real = all.filter((d) => !VIRTUAL.test(d.label) && !PHONE.test(d.label));
    return real.find((d) => BUILT_IN.test(d.label)) || real.find((d) => WIRED.test(d.label)) || real[0]
      || all.find((d) => !VIRTUAL.test(d.label)) || all[0] || null;
  }

  async function openCamera() {
    if (!navigator.mediaDevices) throw Object.assign(new Error("no media"), { name: "NotFoundError" });
    warm = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    const pick = choose(all, cfg.cameraName);
    deviceId = pick ? pick.deviceId : null;
    const current = warm.getVideoTracks()[0];
    if (deviceId && current && current.getSettings().deviceId !== deviceId) {
      warm.getTracks().forEach((t) => t.stop());
      warm = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId } }, audio: false });
    }
    const label = (warm.getVideoTracks()[0] || {}).label || "";
    $("cam").textContent = label ? "Webcam de l'ordinateur : " + label : "";
    return label;
  }

  // Pictures are prepared in a worker, never in the page itself: a page that is covered or reduced gets its timers slowed
  // and its picture encoder delayed by a full second per picture, which made the avatar follow at one picture a second.
  const waiters = [];
  const nextTick = () => new Promise((r) => waiters.push(r));
  const relay = new Worker(URL.createObjectURL(new Blob([`
    // The avatar's own pixels, copied as received: compressing every picture took longer than the gap between two pictures
    // on a PC, and softened hair and skin. Unusual pictures (other layout, rotated, odd size) still go as JPEG.
    async function pixels(frame) {
      const kind = ["I420", "NV12"].indexOf(frame.format), area = frame.visibleRect;
      if (kind < 0 || !area || frame.rotation || frame.flip) return null;
      const w = area.width, h = area.height;
      if (w % 2 || h % 2 || w !== frame.displayWidth || h !== frame.displayHeight) return null;
      try {
        const out = new Uint8Array(7 + frame.allocationSize()), color = frame.colorSpace || {};
        out.set([2, kind, (color.matrix === "bt709" ? 1 : 0) + (color.fullRange ? 2 : 0), w >> 8, w & 255, h >> 8, h & 255]);
        await frame.copyTo(out.subarray(7));
        return out;
      } catch (e) { return null; }
    }
    setInterval(() => postMessage("tick"), 50);
    onmessage = async ({ data: job }) => {
      const canvas = new OffscreenCanvas(2, 2), ctx = canvas.getContext("2d"), reader = job.frames.getReader();
      let last = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        try {
          const now = performance.now(), w = value.displayWidth, h = value.displayHeight;
          if (now - last < job.gap || !w || !h) continue;
          last = now;
          if (job.raw) {
            const out = await pixels(value);
            if (out) { postMessage(out.buffer, [out.buffer]); continue; }
          }
          const k = Math.min(1, job.width / w), cw = Math.round(w * k), ch = Math.round(h * k);
          if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
          ctx.drawImage(value, 0, 0, cw, ch);
          const jpeg = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: job.quality })).arrayBuffer());
          const out = new Uint8Array(jpeg.length + job.mark.length);
          out.set(job.mark); out.set(jpeg, job.mark.length);
          postMessage(out.buffer, [out.buffer]);
        } catch (e) { /* one lost picture, the next one follows */ } finally { value.close(); }
      }
    };
  `], { type: "text/javascript" })));
  relay.onmessage = (e) => {
    if (e.data === "tick") { waiters.splice(0).forEach((r) => r()); return; }
    // A picture that cannot leave at once is dropped. The small private webcam picture (marked 1) may wait behind one avatar picture,
    // otherwise the large avatar pictures would freeze the webcam frame in Weechat.
    const limit = new Uint8Array(e.data, 0, 1)[0] === 1 ? 4000000 : 600000;
    if (ws.readyState === 1 && ws.bufferedAmount < limit) ws.send(e.data);
  };
  // Only the newest picture of a track is kept (maxBufferSize 1): no backlog, so no growing delay.
  const forward = (track, job) => {
    const frames = new MediaStreamTrackProcessor({ track, maxBufferSize: 1 }).readable;
    relay.postMessage(Object.assign({ frames }, job), [frames]);
  };

  const cameraError = (e) => e && e.name === "NotAllowedError" ? "camera_denied" : e && (e.name === "NotReadableError" || e.name === "AbortError") ? "camera_busy" : "camera_missing";
  const optional = async (name, ...args) => { if (typeof engine[name] === "function") await engine[name](...args); };

  async function join() {
    if (!window.AliRtcEngine) return fail("sdk");
    try {
      const support = await window.AliRtcEngine.isSupported();
      if (!support.support) return fail("sdk", support.reason);
      window.AliRtcEngine.setLogLevel(3);
      engine = window.AliRtcEngine.getInstance();
      engine.on("videoSubscribeStateChanged", (userId, _old, now) => { if (now === 3 && userId === cfg.renderUid) showAvatar(userId); });
      engine.on("remoteUserOffLineNotify", (userId) => { if (userId === cfg.renderUid) fail("join", "avatar offline"); });
      engine.on("bye", (code) => fail("join", "bye " + code));
      await optional("setChannelProfile", "communication");
      await optional("setDefaultSubscribeAllRemoteAudioStreams", false);
      await optional("setDefaultSubscribeAllRemoteVideoStreams", true);
      await optional("publishLocalAudioStream", false); // only the picture is sent: the microphone never leaves the PC here
      // A light, steady picture reaches the avatar service sooner than a heavy one: movements are followed with less delay.
      await optional("setCameraCapturerConfiguration", Object.assign({}, cfg.send || {}, deviceId ? { deviceId } : {}));
      await optional("setCameraCapturerContentHint", "motion");
      say("Connexion de l'avatar…");
      await engine.joinChannel(cfg.rtc.token, cfg.rtc.userId);
      if (warm) { warm.getTracks().forEach((t) => t.stop()); warm = null; }
      await optional("startPreview", 1);
      await optional("publishLocalVideoStream", true);
      send({ type: "joined" });
      statsTimer = setInterval(() => measure().catch(() => {}), 5000);
    } catch (e) { fail("join", e); }
  }

  function showAvatar(userId) {
    const video = document.createElement("video");
    video.autoplay = true; video.playsInline = true; video.muted = true;
    $("stage").textContent = ""; $("stage").appendChild(video);
    engine.setRemoteViewConfig(video, userId, 1);
    video.play().catch(() => {});
    say("Avatar en direct dans Weechat Camera.", "ok");
    if (!pumping) { pumping = true; pump(video).catch((e) => fail("join", e)); selfView(); }
  }

  // Speed figures of the call, numbers only. Under a weak connection the picture keeps its rhythm and loses sharpness, not the reverse.
  const seen = {};
  async function measure() {
    const out = { type: "stats", up: {}, down: {} };
    for (const pc of window.weechatLinks) {
      if (pc.connectionState === "closed") continue;
      for (const sender of pc.getSenders()) {
        if (!sender.track || sender.track.kind !== "video") continue;
        const p = sender.getParameters();
        if (p.encodings && p.encodings.length && p.degradationPreference !== "maintain-framerate") {
          p.degradationPreference = "maintain-framerate";
          sender.setParameters(p).catch(() => {});
        }
      }
      (await pc.getStats()).forEach((r) => {
        const rate = (key, value) => {
          const old = seen[r.id + key]; seen[r.id + key] = [value, r.timestamp];
          return old && r.timestamp > old[1] ? (value - old[0]) * 1000 / (r.timestamp - old[1]) : null;
        };
        if (r.type === "outbound-rtp" && r.kind === "video" && (r.frameWidth || 0) >= (out.up.w || 0)) {
          const bits = rate("bytes", (r.bytesSent || 0) * 8);
          out.up = { w: r.frameWidth, h: r.frameHeight, fps: r.framesPerSecond, limit: r.qualityLimitationReason, kbps: bits === null ? null : Math.round(bits / 1000) };
        } else if (r.type === "inbound-rtp" && r.kind === "video" && r.framesDecoded) {
          const wait = rate("wait", r.jitterBufferDelay || 0), emitted = rate("emitted", r.jitterBufferEmittedCount || 0);
          out.down = { w: r.frameWidth, h: r.frameHeight, fps: r.framesPerSecond, buffer: wait !== null && emitted ? Math.round(wait / emitted * 1000) : null };
        } else if (r.type === "candidate-pair" && r.nominated && r.currentRoundTripTime !== undefined) {
          out.rtt = Math.round(r.currentRoundTripTime * 1000);
        } else if (r.type === "remote-inbound-rtp" && r.kind === "video" && r.fractionLost !== undefined) {
          out.loss = Math.round(r.fractionLost * 100);
        }
      });
    }
    send(out);
  }

  // Private monitor: the real webcam, shown only inside Weechat. Started once the avatar is live, and never allowed to end the call.
  async function selfView() {
    try {
      self = await navigator.mediaDevices.getUserMedia({ video: deviceId ? { deviceId: { exact: deviceId } } : true, audio: false });
      forward(self.getVideoTracks()[0], { width: 320, quality: 0.6, gap: 100, mark: [1] });
    } catch (e) { console.warn("self view unavailable", e); }
  }

  // Sends the avatar pictures to Weechat (which feeds Weechat Camera), each one as soon as it is received.
  async function pump(video) {
    if (!window.MediaStreamTrackProcessor) return fail("browser");
    for (let i = 0; i < 200 && !(video.srcObject && video.srcObject.getVideoTracks().length); i++) await nextTick();
    const track = video.srcObject && video.srcObject.getVideoTracks()[0];
    if (!track) return fail("join", "no avatar track");
    // The gap only guards against a flood: pictures that arrive bunched together after a network hiccup are all shown.
    forward(track, { width: cfg.outputWidth || 1280, quality: 0.95, gap: 10, raw: true, mark: [] });
  }

  async function leave() {
    try { if (engine) { await optional("stopPreview"); await optional("leaveChannel"); } } catch (e) { /* closing anyway */ }
    if (warm) warm.getTracks().forEach((t) => t.stop());
    relay.terminate();
    if (statsTimer) clearInterval(statsTimer);
    if (self) self.getTracks().forEach((t) => t.stop());
  }

  ws.onopen = () => send({ type: "hello" });
  ws.onclose = () => { say("Appel terminé.", ""); leave(); };
  ws.onmessage = async (e) => {
    const m = JSON.parse(e.data);
    if (m.type === "config") {
      cfg = m; say("Ouverture de la webcam…");
      try { send({ type: "camera_ok", label: await openCamera() }); say("Préparation de votre avatar…"); }
      catch (err) { fail(cameraError(err), err); }
    } else if (m.type === "join") { join(); }
    else if (m.type === "leave") { await leave(); }
  };
})();
</script></body></html>
"""
