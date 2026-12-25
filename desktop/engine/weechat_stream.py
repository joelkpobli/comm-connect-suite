"""Diffusion en direct vers les réseaux (YouTube, Facebook, TikTok, Twitch…) par leur adresse de diffusion.

Tout part de ce PC par ffmpeg : aucune image ne passe par les serveurs Weechat. Les clés de diffusion sont
enregistrées sur ce PC seulement et ne sont jamais écrites dans un journal.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

_DIR = os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "Weechat")
_FILE = os.path.join(_DIR, "diffusion.json")



def load_guides():
    """Plateformes et guides pas à pas : la même liste que le site (embarquée par l'installateur)."""
    here = Path(__file__).resolve()
    packed = Path(getattr(sys, "_MEIPASS", here.parent)) / "library/stream-platforms.json"
    path = packed if packed.exists() else here.parents[2] / "src/lib/weechat/stream-platforms.json"
    return json.loads(path.read_text(encoding="utf-8"))


GUIDES = {p["name"]: p for p in load_guides()}
# Adresse préremplie seulement quand elle est fixe ; les autres plateformes la donnent avec la clé.
PLATFORMS = {name: p["server"] for name, p in GUIDES.items()}
# largeur, hauteur, débit vidéo en kbit/s
QUALITY = {"Standard 720p": (1280, 720, 2500), "Haute définition 1080p": (1920, 1080, 4500)}
SCREEN = "Écran du PC"
NO_MIC = "Sans micro"
_FORBIDDEN = set("|[]\\'\" \t\r\n")
_NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0


def ffmpeg():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        exe = shutil.which("ffmpeg")
        if not exe:
            raise RuntimeError("Le module vidéo est introuvable : réinstallez Weechat.")
        return exe


def load():
    try:
        with open(_FILE, encoding="utf-8") as f:
            items = json.load(f)
        return [d for d in items if isinstance(d, dict) and d.get("name") and d.get("url") and d.get("key")]
    except (OSError, ValueError):
        return []


def save(items):
    os.makedirs(_DIR, exist_ok=True)
    with open(_FILE, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False)


def endpoint(url, key):
    """Adresse complète d'une destination ; refuse ce qu'aucune plateforme ne fournit."""
    url, key = (url or "").strip(), (key or "").strip()
    if not re.match(r"^rtmps?://[^/\s]+", url):
        raise ValueError("L'adresse doit commencer par rtmp:// ou rtmps:// (copiez celle donnée par la plateforme).")
    if not key:
        raise ValueError("Collez la clé de diffusion donnée par la plateforme.")
    if _FORBIDDEN & set(url + key):
        raise ValueError("L'adresse ou la clé contient un caractère invalide : copiez-la à nouveau, sans espace.")
    return url.rstrip("/") + "/" + key


def has_audio(path):
    r = subprocess.run([ffmpeg(), "-hide_banner", "-i", path], capture_output=True, text=True, errors="replace",
                       creationflags=_NO_WINDOW)
    return "Audio:" in r.stderr


def devices():
    """Caméras et micros vus par Windows (DirectShow) ; listes vides ailleurs."""
    if sys.platform != "win32":
        return [], []
    r = subprocess.run([ffmpeg(), "-hide_banner", "-list_devices", "true", "-f", "dshow", "-i", "dummy"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", creationflags=_NO_WINDOW)
    return parse_devices(r.stderr)


def camera_name(index):
    """Nom Windows de la webcam n° `index` (même ordre que la vérification de la webcam) ; vide si inconnu."""
    try:
        videos = devices()[0]
    except Exception:
        return ""
    return videos[index] if index is not None and 0 <= index < len(videos) else ""


def parse_devices(text):
    videos, audios = [], []
    for line in text.splitlines():
        m = re.search(r'"([^"]+)"\s+\((video|audio|none)\)', line)
        if m and not m.group(1).startswith("@device"):
            (videos if m.group(2) == "video" else audios).append(m.group(1))
    return videos, audios


def command(source, targets, quality, portrait=False, exe=None, fill=True):
    """Ligne ffmpeg : une source, un encodage, toutes les destinations, plus un petit retour d'image pour l'aperçu."""
    if not targets:
        raise ValueError("Ajoutez au moins une destination.")
    w, h, kbps = QUALITY[quality]
    if portrait:
        w, h = h, w
    relay = source["kind"] == "frames"   # images de l'avatar fournies par Weechat lui-même
    cmd = [exe or ffmpeg(), "-hide_banner", "-loglevel", "warning", "-stats", "-stats_period", "2"]
    kind = source["kind"]
    silence = ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"]
    mic = source.get("audio")
    if kind == "file":
        cmd += ["-re", "-stream_loop", "-1", "-i", source["path"]]
        audio = "0:a:0" if source.get("has_audio", True) else "1:a"
        if audio == "1:a":
            cmd += silence
    elif kind == "camera":
        name = f"video={source['video']}" + (f":audio={mic}" if mic else "")
        cmd += ["-f", "dshow", "-rtbufsize", "256M", "-i", name]
        audio = "0:a" if mic else "1:a"
        if not mic:
            cmd += silence
    elif kind == "frames":
        cmd += ["-thread_queue_size", "64", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", f"{w}x{h}",
                "-framerate", "30", "-i", "pipe:0"]
        cmd += ["-thread_queue_size", "512", "-f", "dshow", "-i", f"audio={mic}"] if mic else silence
        audio = "1:a"
    elif kind == "screen":
        cmd += ["-f", "gdigrab", "-framerate", "30", "-draw_mouse", "1", "-i", "desktop"]
        cmd += ["-f", "dshow", "-i", f"audio={mic}"] if mic else silence
        audio = "1:a"
    else:
        raise ValueError("Source inconnue.")
    framing = (f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}" if fill else
               f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2")
    graph = f"[0:v]{framing},setsar=1,fps=30,format=yuv420p"
    graph += "[out]" if relay else ",split=2[out][p];[p]fps=4,scale=-2:270[prev]"
    tee = "|".join(f"[f=flv:onfail=ignore]{t}" for t in targets)
    cmd += ["-filter_complex", graph,
            "-map", "[out]", "-map", audio, "-c:v", "libx264", "-preset", "veryfast", "-tune", "zerolatency",
            "-b:v", f"{kbps}k", "-maxrate", f"{kbps}k", "-bufsize", f"{kbps * 2}k", "-g", "60", "-keyint_min", "60",
            "-sc_threshold", "0", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2",
            "-flags", "+global_header", "-f", "tee", tee]
    if relay:   # l'avatar est déjà à l'écran : pas de retour d'image
        cmd[-3:-3] = ["-shortest"]
    else:
        cmd += ["-map", "[prev]", "-c:v", "mjpeg", "-q:v", "6", "-f", "image2pipe", "pipe:1"]
    return cmd


def scrub(text, secrets):
    for s in secrets:
        if s:
            text = text.replace(s, "•••")
    return text


def _frames(pipe, on_frame, started):
    import cv2
    import numpy as np
    buf, count = b"", 0
    while True:
        chunk = pipe.read(65536)
        if not chunk:
            return
        buf += chunk
        while True:
            a = buf.find(b"\xff\xd8")
            b = buf.find(b"\xff\xd9", a + 2) if a >= 0 else -1
            if b < 0:
                break
            jpg, buf = buf[a:b + 2], buf[b + 2:]
            img = cv2.imdecode(np.frombuffer(jpg, np.uint8), cv2.IMREAD_COLOR)
            if img is not None and on_frame:
                count += 1
                started.set()
                on_frame(img, 30.0)
        if len(buf) > 4_000_000:
            buf = b""


def frame_size(quality, portrait=False):
    w, h, _ = QUALITY[quality]
    return (h, w) if portrait else (w, h)


def _feed(pipe, get_frame, size, stop, proc):
    """Écrit l'image la plus récente à cadence fixe de 30 images/s ; fermer le tube termine le direct."""
    import cv2
    import weechat_cloud
    picture, seen, began, sent = None, None, time.time(), 0
    try:
        while not stop.is_set() and proc.poll() is None:
            if time.time() - began < sent / 30:
                stop.wait(0.008)
                continue
            frame = get_frame()
            if frame is not None and frame is not seen:
                seen = frame
                picture = cv2.cvtColor(weechat_cloud.cover(frame, size), cv2.COLOR_BGR2YUV_I420).tobytes()
            if picture is None:
                stop.wait(0.05)
                began = time.time()
                continue
            pipe.write(picture)
            sent += 1
    except (OSError, ValueError):
        pass
    finally:
        try:
            pipe.close()
        except OSError:
            pass


def run(cmd, stop, log=print, on_frame=None, secrets=(), feed=None):
    """Un passage de ffmpeg ; renvoie (durée en secondes, dernière erreur lisible).
    `feed` = (fonction qui donne l'image, taille) quand Weechat fournit lui-même les images."""
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            creationflags=_NO_WINDOW)
    began, started, errors = time.time(), threading.Event(), []

    def read_errors():
        for raw in iter(lambda: proc.stderr.readline(), b""):
            for line in raw.decode("utf-8", "replace").replace("\r", "\n").splitlines():
                line = scrub(line.strip(), secrets)
                if line and not line.startswith("frame="):
                    errors.append(line)
                    del errors[:-6]
    threading.Thread(target=read_errors, daemon=True).start()
    threading.Thread(target=_frames, args=(proc.stdout, on_frame, started), daemon=True).start()
    writer = None
    if feed:
        writer = threading.Thread(target=_feed, args=(proc.stdin, feed[0], feed[1], stop, proc), daemon=True)
        writer.start()
    while proc.poll() is None and not stop.is_set():
        stop.wait(0.3)
    if writer:
        writer.join(3)   # le tube fermé, ffmpeg termine proprement
    if proc.poll() is None:
        try:
            if not writer:
                proc.stdin.write(b"q")
                proc.stdin.flush()
            proc.wait(5)
        except Exception:
            proc.kill()
            proc.wait(5)
    return time.time() - began, (errors[-1] if errors else "")


def broadcast(make_cmd, stop, log=print, on_frame=None, secrets=(), retries=5, pause=5, feed=None):
    """Diffuse jusqu'à l'arrêt ; une coupure de connexion relance la diffusion, sans jamais boucler sans fin."""
    failures = 0
    while not stop.is_set():
        lasted, error = run(make_cmd(), stop, log, on_frame, secrets, feed)
        if stop.is_set():
            return
        failures = 1 if lasted > 60 else failures + 1
        if failures > retries:
            raise RuntimeError(f"Diffusion interrompue : {error or 'la plateforme a refusé la connexion'}. "
                               "Vérifiez l'adresse, la clé et votre connexion.")
        log(f"Diffusion coupée ({error or 'connexion perdue'}) : nouvelle tentative dans {pause} s…")
        stop.wait(pause)
