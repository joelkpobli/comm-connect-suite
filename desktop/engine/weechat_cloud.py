"""Weechat Cloud Live — client : webcam → passerelle GPU → caméra virtuelle.

Les images partent en JPEG par WebSocket (HTTPS, port standard) et reviennent
transformées. `on_live` est appelé une seule fois, quand la première image d'avatar
est réellement envoyée à Weechat Camera : c'est le seul moment où le débit peut démarrer.

Usage : python weechat_cloud.py --server https://POD:8443 --token JETON [--camera 1]
"""
import argparse, asyncio, base64, json, sys, time
import aiohttp, cv2, numpy as np

import weechat_swap

SEND_WIDTH, SEND_QUALITY, MAX_FPS = 448, 70, 20  # la webcam ne sert que de capteur de mouvements
CAMERA_SIZE = (960, 540)
IN_FLIGHT = 2            # images envoyées sans réponse : s'adapte seul au débit de la connexion
HELLO_TIMEOUT = 90       # vérification du compte + chargement de l'avatar
FIRST_FRAME_TIMEOUT = 60
STALL_TIMEOUT = 20       # plus aucune image reçue en cours d'appel
REFUSED = {
    "unauthorized": "Compte Weechat refusé : reconnectez-vous.",
    "busy": "Ressources momentanément occupées, réessayez dans un instant.",
    "avatar": "Aucun visage détecté sur la photo d'avatar : choisissez un portrait net, de face.",
}
NOT_BILLED = " Aucun point n'a été débité."


def encode_avatar(path):
    # Windows : lire les octets avec Python/NumPy, pas le chemin avec OpenCV.
    try:
        data = np.fromfile(path, dtype=np.uint8)
        img = cv2.imdecode(data, cv2.IMREAD_COLOR) if data.size else None
    except (OSError, ValueError, cv2.error):
        img = None
    if img is None:
        raise RuntimeError("Photo d'avatar illisible.")
    h, w = img.shape[:2]
    if max(h, w) > 1024:
        k = 1024 / max(h, w); img = cv2.resize(img, (int(w * k), int(h * k)))
    return base64.b64encode(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])[1]).decode()


def encode_frame(img):
    h, w = img.shape[:2]
    if w > SEND_WIDTH:
        img = cv2.resize(img, (SEND_WIDTH, int(h * SEND_WIDTH / w)), interpolation=cv2.INTER_AREA)
    return cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, SEND_QUALITY])[1].tobytes()


def fit_canvas(bgr, size):
    """Place l'avatar entier dans un format de caméra standard ; les bords sont remplis par un fond flou du même avatar."""
    W, H = size
    h, w = bgr.shape[:2]
    if (w, h) == (W, H):
        return bgr
    k = max(W / w, H / h)
    bg = cv2.resize(bgr, (max(W, int(w * k + 0.5)), max(H, int(h * k + 0.5))), interpolation=cv2.INTER_LINEAR)
    y, x = (bg.shape[0] - H) // 2, (bg.shape[1] - W) // 2
    canvas = (cv2.GaussianBlur(bg[y:y + H, x:x + W], (0, 0), 18) * 0.55).astype(np.uint8)
    k = min(W / w, H / h)
    fw, fh = min(W, int(w * k + 0.5)), min(H, int(h * k + 0.5))
    x, y = (W - fw) // 2, (H - fh) // 2
    canvas[y:y + fh, x:x + fw] = cv2.resize(bgr, (fw, fh), interpolation=cv2.INTER_LINEAR)
    return canvas


async def run(server, token, camera="auto", log=print, stop=None, avatar=None, on_frame=None, avatar_file=None, on_live=None):
    stopped = lambda: bool(stop and stop.is_set())
    avatar_image = encode_avatar(avatar_file) if avatar_file else None
    cap, _ = weechat_swap.open_camera(str(camera), log)
    loop = asyncio.get_running_loop()
    state = {"flight": 0, "live": False, "last": time.time(), "error": None}
    vcam = None
    try:
        log("Connexion au serveur vidéo…")
        async with aiohttp.ClientSession(headers={"User-Agent": "Weechat/1.0"}) as http:
            try:
                ws = await asyncio.wait_for(http.ws_connect(server.rstrip("/") + "/ws", heartbeat=20, max_msg_size=8 * 1024 * 1024), 30)
            except (aiohttp.ClientError, asyncio.TimeoutError):
                raise RuntimeError("Le serveur vidéo ne répond pas encore. Réessayez dans une minute." + NOT_BILLED)
            try:
                await ws.send_json({"token": token, "avatar": avatar, "avatar_image": avatar_image})
                log("Préparation de votre avatar…")
                try:
                    hello = json.loads(await ws.receive_str(timeout=HELLO_TIMEOUT))
                except Exception:
                    raise RuntimeError("Le serveur vidéo n'a pas confirmé l'avatar. Réessayez." + NOT_BILLED)
                if not hello.get("ok"):
                    raise RuntimeError(REFUSED.get(hello.get("error"), "Le serveur vidéo a refusé l'appel.") + NOT_BILLED)

                async def send():
                    while not stopped() and not ws.closed:
                        if state["flight"] >= IN_FLIGHT:
                            await asyncio.sleep(0.004)
                            continue
                        t = time.time()
                        ok, img = await loop.run_in_executor(None, cap.read)
                        if not ok:
                            state["error"] = "La webcam a cessé d'envoyer des images."
                            return await ws.close()
                        state["flight"] += 1
                        await ws.send_bytes(await loop.run_in_executor(None, encode_frame, img))
                        await asyncio.sleep(max(0.0, 1 / MAX_FPS - (time.time() - t)))

                async def watch():
                    while not ws.closed:
                        if stopped():
                            return await ws.close()
                        limit = STALL_TIMEOUT if state["live"] else FIRST_FRAME_TIMEOUT
                        if time.time() - state["last"] > limit:
                            state["error"] = ("Le flux vidéo s'est interrompu : appel arrêté, le débit des points est stoppé."
                                              if state["live"] else "Aucune image reçue du serveur vidéo." + NOT_BILLED)
                            return await ws.close()
                        await asyncio.sleep(0.3)

                tasks = [asyncio.ensure_future(send()), asyncio.ensure_future(watch())]
                size, fps, prev = None, 0.0, time.time()
                try:
                    async for msg in ws:
                        state["flight"] = max(0, state["flight"] - 1)
                        if msg.type != aiohttp.WSMsgType.BINARY:
                            continue
                        bgr = cv2.imdecode(np.frombuffer(msg.data, np.uint8), cv2.IMREAD_COLOR)
                        if bgr is None:
                            continue
                        if size is None:
                            size = CAMERA_SIZE  # format standard : WhatsApp, Zoom et Meet refusent les tailles inhabituelles
                            vcam = weechat_swap.open_vcam(size[0], size[1], log)
                            if vcam is None:
                                state["error"] = "Weechat Camera est introuvable sur ce PC : réinstallez Weechat." + NOT_BILLED
                                break
                        bgr = fit_canvas(bgr, size)
                        vcam.send(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
                        now = time.time()
                        fps = 0.9 * fps + 0.1 / max(now - prev, 1e-3) if fps else 1 / max(now - prev, 1e-3)
                        prev = state["last"] = now
                        if not state["live"]:
                            state["live"] = True
                            log("Avatar en direct dans Weechat Camera : vous pouvez lancer votre appel.")
                            if on_live:
                                on_live()
                        if on_frame:
                            on_frame(bgr, fps)
                finally:
                    for t in tasks:
                        t.cancel()
                    await asyncio.gather(*tasks, return_exceptions=True)
            finally:
                await ws.close()
        if state["error"]:
            raise RuntimeError(state["error"])
        if not stopped():
            raise RuntimeError("Connexion au serveur vidéo perdue : appel arrêté" + ("." if state["live"] else "." + NOT_BILLED))
    finally:
        cap.release()
        if vcam is not None:
            try:
                vcam.close()
            except Exception:
                pass


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--server", required=True)
    p.add_argument("--token", required=True)
    p.add_argument("--camera", default="auto")
    p.add_argument("--avatar", default=None)
    a = p.parse_args()
    try:
        asyncio.run(run(a.server, a.token, a.camera, avatar=a.avatar))
    except Exception as e:
        print("Erreur :", e, file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
