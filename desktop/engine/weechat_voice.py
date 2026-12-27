"""Weechat Swap Live — mode « Voix & Traduction » : la voix traduite de l'utilisateur.

Le micro est envoyé au service de traduction en continu ; la voix traduite revient et est jouée dans
« CABLE Input », que l'application d'appel écoute comme micro (« CABLE Output »). L'interlocuteur entend
donc la voix choisie dans sa langue, jamais le micro d'origine. Rien n'est enregistré.
Sous-titres : le son de l'appel (ce que dit l'interlocuteur, lu sur la sortie audio du PC) est traduit en
texte dans la langue de l'utilisateur ; ce texte n'est qu'affiché.
L'accès de courte durée vient du site, qui ne le remet que pendant un appel ouvert dans ce mode.
"""
import asyncio, base64, json, os, re, subprocess, threading, wave

import aiohttp, numpy as np

RATE = 24000        # format du service : PCM 16 bits mono
DEVICE_RATE = 48000  # format des périphériques Windows
CHUNK = RATE // 10   # 100 ms
START_TIMEOUT = 20

# Mêmes langues que la traduction du site (src/lib/weechat/palabra.ts) ; un test vérifie l'égalité.
LANGUAGES = {
    "fr": "Français", "en": "English", "es": "Español", "de": "Deutsch", "pt": "Português", "it": "Italiano",
    "nl": "Nederlands", "ar": "العربية", "zh": "中文", "ja": "日本語", "ko": "한국어", "ru": "Русский",
    "tr": "Türkçe", "pl": "Polski", "uk": "Українська", "hi": "हिन्दी", "id": "Bahasa Indonesia",
    "sv": "Svenska", "da": "Dansk", "fi": "Suomi", "cs": "Čeština", "sk": "Slovenčina", "ro": "Română",
    "bg": "Български", "el": "Ελληνικά", "he": "עברית", "hu": "Magyar", "vi": "Tiếng Việt",
    "ms": "Bahasa Melayu", "hr": "Hrvatski", "no": "Norsk", "fil": "Filipino", "ta": "தமிழ்",
    "cy": "Cymraeg", "ca": "Català", "et": "Eesti", "lv": "Latviešu", "lt": "Lietuvių", "sl": "Slovenščina",
    "sr": "Српски", "mk": "Македонски", "be": "Беларуская", "hy": "Հայերեն", "kk": "Қазақ", "gl": "Galego",
    "sw": "Kiswahili", "th": "ไทย", "ur": "اردو",
}
# Voix proposées par le service : il choisit la meilleure voix aiguë ou grave pour la langue parlée.
VOICES = {"Voix féminine": "default_high", "Voix masculine": "default_low"}
MY_VOICE = "Ma voix importée"
VOICE_ID = re.compile(r"^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$")  # voix importée du compte, remise par le site

# Échantillon d'une voix importée : règles du service (30 s minimum, 10 Mo maximum, une seule personne, sans bruit).
SAMPLE_TYPES = {".wav": ("wav", "audio/wav"), ".mp3": ("mp3", "audio/mpeg"), ".m4a": ("m4a", "audio/x-m4a"), ".flac": ("flac", "audio/flac")}
SAMPLE_MAX_BYTES = 10 * 1024 * 1024
SAMPLE_MIN_SECONDS = 30
# Langues acceptées pour l'échantillon (identiques à SAMPLE_LANGS côté site).
SAMPLE_LANGS = ("ar", "bg", "cs", "cy", "da", "de", "el", "en", "es", "fi", "fil", "fr", "he", "hi", "hr", "hu", "id", "it",
                "ja", "ko", "ms", "nl", "no", "pl", "pt", "ro", "ru", "sk", "sv", "ta", "tr", "uk", "vi", "zh")


class VoiceError(RuntimeError):
    pass


def set_task(source, target, voice):
    if source not in LANGUAGES or target not in LANGUAGES:
        raise VoiceError("Langue non prise en charge.")
    if source == target:
        raise VoiceError("Choisissez deux langues différentes.")
    if voice not in VOICES.values() and not VOICE_ID.match(str(voice)):
        raise VoiceError("Voix inconnue.")
    return {"message_type": "set_task", "data": {
        "input_stream": {"content_type": "audio", "source": {"type": "ws", "format": "pcm_s16le", "sample_rate": RATE, "channels": 1}},
        "output_stream": {"content_type": "audio", "target": {"type": "ws", "format": "pcm_s16le"}},
        "pipeline": {
            "transcription": {"source_language": source},
            "translations": [{"target_language": target, "speech_generation": {"voice_cloning": False, "voice_id": voice}}],
            "allowed_message_types": ["validated_transcription", "translated_transcription"],
        }}}


def parse(raw):
    """Message du service -> (genre, contenu) ; None si sans intérêt."""
    try:
        m = json.loads(raw)
    except (TypeError, ValueError):
        return None
    d = m.get("data")
    if isinstance(d, str):
        try:
            d = json.loads(d)
        except ValueError:
            d = None
    d = d if isinstance(d, dict) else {}
    kind = m.get("message_type")
    if kind == "output_audio_data":
        return ("audio", base64.b64decode(d["data"])) if isinstance(d.get("data"), str) else None
    if kind == "task_status":
        return ("started", None) if d.get("task_status") == "running" else None
    if kind == "end_of_stream":
        return ("end", None)
    if kind == "error":
        return ("error", str(d.get("desc") or d.get("message") or "erreur"))
    if kind in ("validated_transcription", "translated_transcription"):
        text = (d.get("transcription") or {}).get("text")
        if isinstance(text, str) and text.strip():
            return ("said" if kind == "validated_transcription" else "heard", text.strip())
    return None


def check_sample(path):
    """Fichier audio d'une voix à importer -> (type, format) ; lève VoiceError s'il ne peut pas convenir."""
    kind = SAMPLE_TYPES.get(os.path.splitext(path)[1].lower())
    if not kind:
        raise VoiceError("Format non accepté : choisissez un fichier MP3, WAV, M4A ou FLAC.")
    try:
        size = os.path.getsize(path)
    except OSError:
        raise VoiceError("Fichier illisible.")
    if size == 0:
        raise VoiceError("Le fichier est vide.")
    if size > SAMPLE_MAX_BYTES:
        raise VoiceError("Fichier trop lourd : 10 Mo maximum.")
    seconds = None
    if kind[0] == "wav":
        try:
            with wave.open(path) as w:
                seconds = w.getnframes() / float(w.getframerate() or 1)
        except (wave.Error, EOFError, OSError):
            seconds = None  # WAV particulier : le service décidera
    if seconds is None:
        import imageio_ffmpeg
        # Decode completely to count samples, without storing audio, to reject short or corrupt compressed files too.
        cmd = [imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", path, "-t", "31", "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1"]
        try:
            result = subprocess.run(cmd, capture_output=True, timeout=45, creationflags=0x08000000 if os.name == "nt" else 0)
            if result.returncode or not result.stdout:
                raise VoiceError("Ce fichier audio est illisible.")
            seconds = len(result.stdout) / 16000
        except (OSError, subprocess.TimeoutExpired):
            raise VoiceError("Ce fichier audio ne peut pas être vérifié. Essayez en WAV.")
    if seconds < SAMPLE_MIN_SECONDS:
        raise VoiceError(f"Enregistrement trop court ({int(seconds)} s) : 30 secondes minimum.")
    return kind


def to_service(block):
    """Micro 48 kHz mono (int16) -> 24 kHz mono : moyenne de deux échantillons voisins."""
    a = np.asarray(block, dtype=np.int16).reshape(-1)
    a = a[: a.size - a.size % 2].astype(np.int32)
    return ((a[0::2] + a[1::2]) // 2).astype(np.int16).tobytes()


def to_device(pcm):
    """Voix 24 kHz mono -> 48 kHz stéréo (int16) pour la sortie Windows."""
    a = np.frombuffer(pcm[: len(pcm) - len(pcm) % 2], dtype=np.int16)
    return np.repeat(np.repeat(a, 2)[:, None], 2, axis=1)


def cable_output():
    """Numéro de la sortie « CABLE Input » (micro virtuel), ou None si VB-CABLE n'est pas installé."""
    try:
        import sounddevice as sd
        for i, d in enumerate(sd.query_devices()):
            if d["max_output_channels"] >= 2 and "cable input" in d["name"].lower():
                return i
    except Exception:
        pass
    return None


CABLE_MISSING = ("Micro virtuel introuvable : installez VB-CABLE (gratuit, vb-audio.com/Cable), redémarrez le PC, "
                 "puis choisissez « CABLE Output » comme micro dans votre application d'appel.")


class Speaker:
    """Joue la voix traduite dans la sortie choisie, sans jamais bloquer la réception."""

    def __init__(self, device):
        import sounddevice as sd
        self.buf, self.lock = np.zeros((0, 2), dtype=np.int16), threading.Lock()
        self.stream = sd.OutputStream(samplerate=DEVICE_RATE, channels=2, dtype="int16", device=device, callback=self._cb)
        self.stream.start()

    def _cb(self, out, frames, _time, _status):
        with self.lock:
            n = min(frames, len(self.buf))
            out[:n] = self.buf[:n]
            out[n:] = 0
            self.buf = self.buf[n:]

    def write(self, pcm):
        with self.lock:
            self.buf = np.concatenate([self.buf, to_device(pcm)])

    def close(self):
        try:
            self.stream.stop(); self.stream.close()
        except Exception:
            pass


class Microphone:
    """Micro par défaut de Windows, remis par blocs de 100 ms au format du service."""

    def __init__(self, loop, queue):
        import sounddevice as sd
        put = lambda data: None if queue.full() else queue.put_nowait(data)
        self.stream = sd.InputStream(samplerate=DEVICE_RATE, channels=1, dtype="int16", blocksize=DEVICE_RATE // 10,
                                     callback=lambda data, *_: loop.call_soon_threadsafe(put, to_service(data)))
        self.stream.start()

    def close(self):
        try:
            self.stream.stop(); self.stream.close()
        except Exception:
            pass


class Loopback:
    """Son joué par le PC (la voix de l'interlocuteur dans l'application d'appel), par blocs de 100 ms.

    La voix traduite de l'utilisateur sort dans « CABLE Input », pas ici : elle n'est donc pas sous-titrée.
    """

    def __init__(self, loop, queue):
        import soundcard as sc
        self.alive = True
        speaker = sc.default_speaker()
        if "cable input" in speaker.name.lower():
            raise VoiceError("Choisissez votre casque comme sortie audio par défaut de Windows, pas CABLE Input.")
        device = sc.get_microphone(id=str(speaker.name), include_loopback=True)
        put = lambda data: None if queue.full() else queue.put_nowait(data)

        def work():
            try:
                with device.recorder(samplerate=DEVICE_RATE, channels=2) as rec:
                    while self.alive:
                        data = rec.record(numframes=DEVICE_RATE // 10)
                        loop.call_soon_threadsafe(put, to_service(mix(data)))
            except Exception:
                if self.alive:
                    try:
                        loop.call_soon_threadsafe(put, "Le son de l'appel ne peut plus être lu : sous-titres interrompus.")
                    except RuntimeError:
                        pass
        threading.Thread(target=work, daemon=True).start()

    def close(self):
        self.alive = False


def mix(data):
    """Bloc stéréo en nombres flottants (-1..1) -> mono 16 bits."""
    a = np.asarray(data, dtype=np.float32)
    if a.ndim == 2:
        a = a.mean(axis=1)
    return (np.clip(a, -1.0, 1.0) * 32767).astype(np.int16)


async def captions(ticket, source, target, stop, on_text, feed=None, on_original=None):
    """Sous-titre en `target` ce qui est dit en `source` dans le son du PC, jusqu'à `stop`.

    Aucune voix n'est jouée : seul le texte traduit est remis à `on_text`. `feed` remplace le son du PC pendant les essais.
    """
    loop = asyncio.get_running_loop()
    queue = feed or asyncio.Queue(maxsize=50)
    capture = None
    if feed is None:
        try:
            capture = Loopback(loop, queue)
        except Exception:
            raise VoiceError("Le son de l'appel ne peut pas être lu sur ce PC : sous-titres indisponibles.")
    try:
        return await run(ticket, source, target, VOICES["Voix masculine"], stop,
                         on_text=lambda kind, text: on_text(text) if kind == "heard" else on_original(text) if on_original else None, feed=queue, sink=lambda _pcm: None)
    finally:
        if capture:
            capture.close()


async def run(ticket, source, target, voice, stop, log=print, on_text=None, on_ready=None, feed=None, sink=None):
    """Traduit le micro jusqu'à `stop`. Renvoie "stopped", "ended" ou lève VoiceError.

    `feed` (file asyncio de blocs PCM 24 kHz) et `sink` (fonction recevant la voix traduite) remplacent le
    micro et la sortie pendant les essais ; sans eux, le micro par défaut et « CABLE Input » sont utilisés.
    """
    task = set_task(source, target, voice)
    loop = asyncio.get_running_loop()
    mic = speaker = None
    queue = feed or asyncio.Queue(maxsize=50)
    if sink is None:
        device = cable_output()
        if device is None:
            raise VoiceError(CABLE_MISSING)
        try:
            speaker = Speaker(device)
        except Exception:
            raise VoiceError("La sortie « CABLE Input » est inutilisable. Vérifiez VB-CABLE dans les sons de Windows.")
        sink = speaker.write
    url = f"{ticket['wsUrl']}?token={ticket['token']}"
    started = asyncio.Event()

    async def send(ws):
        await started.wait()
        while not stop.is_set():
            try:
                block = await asyncio.wait_for(queue.get(), 0.5)
            except asyncio.TimeoutError:
                continue
            if isinstance(block, str):
                raise VoiceError(block)
            for i in range(0, len(block), CHUNK * 2):
                await ws.send_str(json.dumps({"message_type": "input_audio_data",
                                              "data": {"data": base64.b64encode(block[i:i + CHUNK * 2]).decode()}}))

    try:
        async with aiohttp.ClientSession() as http:
            try:
                ws = await http.ws_connect(url, heartbeat=20, timeout=15)
            except (aiohttp.ClientError, asyncio.TimeoutError):
                raise VoiceError("Le service de traduction est injoignable.")
            try:
                await ws.send_str(json.dumps(task))
                sender = asyncio.create_task(send(ws))
                t0 = loop.time()
                try:
                    while True:
                        if stop.is_set():
                            await ws.send_str(json.dumps({"message_type": "end_task", "data": {}}))
                            return "stopped"
                        if sender.done():
                            error = sender.exception()
                            if error:
                                raise error
                        if not started.is_set() and loop.time() - t0 > START_TIMEOUT:
                            raise VoiceError("Le service de traduction n'a pas démarré.")
                        try:
                            msg = await ws.receive(timeout=0.5)
                        except asyncio.TimeoutError:
                            continue
                        if msg.type in (aiohttp.WSMsgType.CLOSED, aiohttp.WSMsgType.CLOSING, aiohttp.WSMsgType.ERROR):
                            return "ended"
                        if msg.type != aiohttp.WSMsgType.TEXT:
                            continue
                        ev = parse(msg.data)
                        if not ev:
                            continue
                        kind, body = ev
                        if kind == "started" and not started.is_set():
                            if feed is None:
                                try:
                                    mic = Microphone(loop, queue)
                                except Exception:
                                    raise VoiceError("Micro inutilisable : vérifiez le micro par défaut de Windows.")
                            started.set()
                            if on_ready:
                                on_ready()
                        elif kind == "audio":
                            sink(body)
                        elif kind in ("said", "heard") and on_text:
                            on_text(kind, body)
                        elif kind == "error":
                            raise VoiceError(f"Traduction interrompue ({body}).")
                        elif kind == "end":
                            return "ended"
                finally:
                    sender.cancel()
                    await asyncio.gather(sender, return_exceptions=True)
            finally:
                await ws.close()
    finally:
        if mic:
            mic.close()
        if speaker:
            speaker.close()


def play_preview(url, stop):
    """Existing public sample, on this PC only. No TTS, provider session or debit."""
    import urllib.request
    from urllib.parse import urlparse
    import imageio_ffmpeg
    import tempfile
    from pathlib import Path
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.netloc != "www.weechat.online" or not parsed.path.startswith("/__l5e/assets-v1/"):
        raise VoiceError("Extrait audio inconnu.")
    if stop.is_set():
        return
    with urllib.request.urlopen(url, timeout=15) as response:
        data = response.read(2 * 1024 * 1024 + 1)
    if len(data) > 2 * 1024 * 1024:
        raise VoiceError("Extrait trop lourd.")
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "preview.mp3"
        path.write_bytes(data)
        result = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(path),
                                 "-t", "15", "-f", "s16le", "-ac", "2", "-ar", "48000", "pipe:1"],
                                capture_output=True, timeout=20, creationflags=0x08000000 if os.name == "nt" else 0)
    if result.returncode or not result.stdout:
        raise VoiceError("Extrait illisible.")
    # Never monitor into the call's virtual microphone.
    import sounddevice as sd
    device = sd.query_devices(kind="output")
    if "cable" in device["name"].lower():
        raise VoiceError("Choisissez votre casque comme sortie Windows pour écouter sans diffuser dans l’appel.")
    if stop.is_set():
        return
    pcm = np.frombuffer(result.stdout, dtype=np.int16).reshape(-1, 2)
    with sd.OutputStream(samplerate=48000, channels=2, dtype="int16") as stream:
        for offset in range(0, len(pcm), 4800):
            if stop.is_set():
                break
            stream.write(pcm[offset:offset + 4800])
