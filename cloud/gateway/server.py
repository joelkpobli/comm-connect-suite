"""Weechat Cloud Live — passerelle GPU.

Reçoit les images de la webcam du client Weechat par WebSocket (JPEG), applique le
moteur d'avatar et renvoie une image transformée par image reçue. Le WebSocket passe
par le proxy HTTP du fournisseur, contrairement à l'UDP du WebRTC qui y était bloqué.
Aucun enregistrement : les images restent en mémoire.

Moteur : WEECHAT_ENGINE=passthrough (test réseau, renvoie l'image telle quelle,
annoncé comme tel) ou un module Python exposant `load()` et `Session`.
"""
import asyncio, importlib, json, logging, os, time
import aiohttp, cv2, numpy as np
from aiohttp import web

log = logging.getLogger("weechat-gateway")
SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
ENGINE_NAME = os.environ.get("WEECHAT_ENGINE", "passthrough")
MAX_SESSIONS = int(os.environ.get("WEECHAT_MAX_SESSIONS", "2"))
OUT_SIDE = int(os.environ.get("WEECHAT_OUT_SIDE", "640"))  # plus grand côté de l'image renvoyée
OUT_QUALITY = int(os.environ.get("WEECHAT_OUT_QUALITY", "72"))
HELLO_TIMEOUT, FRAME_TIMEOUT = 20, 30
sessions: set = set()


class Engine:
    def __init__(self, name):
        self.name = name
        self.mod = None if name == "passthrough" else importlib.import_module(name)
        if self.mod:
            self.mod.load()

    def process(self, bgr):
        return bgr if self.mod is None else self.mod.process(bgr)

    def session(self, avatar_id, avatar_image=None):
        """Moteur par appel : l'avatar (catalogue ou photo envoyée, gardée en mémoire) est chargé une fois."""
        if self.mod is None or not hasattr(self.mod, "Session"):
            return self
        if avatar_image:
            import base64
            raw = base64.b64decode(avatar_image.split(",")[-1])
            if len(raw) > 6_000_000:
                raise ValueError("photo trop lourde")
            return self.mod.Session(raw)
        path = self.mod.avatar_path(avatar_id)
        if not path:
            raise ValueError("avatar inconnu")
        return self.mod.Session(path)


ENGINE = None


def transform(engine, data):
    """Une image JPEG reçue → une image JPEG transformée (None si l'image reçue est illisible)."""
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return None
    out = engine.process(img)
    h, w = out.shape[:2]
    if max(h, w) > OUT_SIDE:
        k = OUT_SIDE / max(h, w)
        out = cv2.resize(out, (int(w * k) // 2 * 2, int(h * k) // 2 * 2), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", out, [cv2.IMWRITE_JPEG_QUALITY, OUT_QUALITY])
    return buf.tobytes() if ok else None


async def verify_user(token):
    """Vérifie le jeton de session Weechat auprès de Supabase ; renvoie l'id ou None."""
    if not (SUPABASE_URL and SUPABASE_KEY and token):
        return None
    async with aiohttp.ClientSession() as s:
        async with s.get(f"{SUPABASE_URL}/auth/v1/user",
                         headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {token}"}) as r:
            if r.status != 200:
                return None
            return (await r.json()).get("id")


async def health(_):
    return web.json_response({"ok": True, "engine": ENGINE.name, "sessions": len(sessions), "max_sessions": MAX_SESSIONS,
                              "stream": "ws", "avatar_validated": ENGINE.name != "passthrough"})


async def stream(request):
    """Protocole : 1er message texte {token, avatar, avatar_image} → {ok} ou {error} ; puis une image JPEG renvoyée par image JPEG reçue."""
    ws = web.WebSocketResponse(heartbeat=20, max_msg_size=8 * 1024 * 1024)
    await ws.prepare(request)
    loop = asyncio.get_running_loop()
    try:
        hello = json.loads(await ws.receive_str(timeout=HELLO_TIMEOUT))
        user = await verify_user(str(hello.get("token") or ""))
    except Exception:
        hello, user = {}, None
    if not user:
        await ws.send_json({"error": "unauthorized"})
        await ws.close()
        return ws
    if len(sessions) >= MAX_SESSIONS:
        await ws.send_json({"error": "busy"})
        await ws.close()
        return ws
    sessions.add(ws)  # réservé dès maintenant : la garde d'inactivité voit l'appel pendant le chargement de l'avatar
    started, frames = time.time(), 0
    try:
        try:
            engine = await loop.run_in_executor(None, ENGINE.session, hello.get("avatar"), hello.get("avatar_image"))
        except ValueError as e:
            await ws.send_json({"error": "avatar", "detail": str(e)})
            return ws
        await ws.send_json({"ok": True, "engine": ENGINE.name})
        while True:
            msg = await ws.receive(timeout=FRAME_TIMEOUT)
            if msg.type != aiohttp.WSMsgType.BINARY:
                break
            try:
                out = await loop.run_in_executor(None, transform, engine, msg.data)
            except Exception:
                log.exception("image non transformée")
                out = None
            # Toujours une réponse par image reçue : le client compte les images en vol.
            await (ws.send_bytes(out) if out else ws.send_json({"skip": True}))
            frames += 1
    except (asyncio.TimeoutError, ConnectionError):
        pass
    finally:
        sessions.discard(ws)
        log.info("session %s fin (%.0fs, %d images)", user, time.time() - started, frames)
        await ws.close()
    return ws


async def on_shutdown(_):
    await asyncio.gather(*[ws.close() for ws in list(sessions)], return_exceptions=True)


def make_app():
    app = web.Application()
    app.router.add_get("/health", health)
    app.router.add_get("/ws", stream)
    app.on_shutdown.append(on_shutdown)
    return app


def main():
    global ENGINE
    logging.basicConfig(level=logging.INFO)
    ENGINE = Engine(ENGINE_NAME)
    web.run_app(make_app(), port=int(os.environ.get("PORT", "8443")))


if __name__ == "__main__":
    main()
