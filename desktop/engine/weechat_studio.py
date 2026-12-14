"""Weechat Studio — Diffusion Vidéo : diffusion d'une vidéo MP4 en boucle dans la caméra virtuelle.

Traitement 100 % local, aucune image envoyée ni enregistrée.
Les heures Studio sont contrôlées par l’application et son compteur authentifié, pas par ce lecteur.
"""
import time

import cv2

import weechat_swap
from weechat_cloud import present

# Le pilote de Weechat Camera ne propose que des formats horizontaux aux applications et étire
# toute autre forme : une vidéo verticale est donc placée dans un cadre 16:9, jamais envoyée telle quelle.
SIZES = {"Standard 720p": (1280, 720), "Haute définition 1080p": (1920, 1080)}
OUT_W, OUT_H = SIZES["Standard 720p"]


def video_size(path):
    """Largeur et hauteur réelles de la première image (rotation des vidéos de téléphone comprise)."""
    cap = cv2.VideoCapture(path)
    try:
        ok, frame = cap.read()
    finally:
        cap.release()
    if not ok or frame is None:
        return None
    return frame.shape[1], frame.shape[0]


def advice(w, h):
    """Conseil affiché après le choix d'une vidéo, selon sa forme et sa taille."""
    if h > w:
        return (f"Vidéo verticale {w}×{h} : « Image entière (bords flous) » la centre dans le cadre horizontal de Weechat Camera, "
                "« Plein cadre (sans bords) » coupe le haut et le bas.")
    if h < 720:
        return (f"Vidéo horizontale {w}×{h} : résolution faible, l'image sera peu nette. "
                "Utilisez une vidéo d'au moins 1280×720.")
    return f"Vidéo horizontale {w}×{h} : format adapté aux appels sur ordinateur."


def play(path, stop_event, log=print, on_frame=None, loop=True, vcam_on=True, audio_out=None,
         size=(OUT_W, OUT_H), fill=False, orientation="landscape", background=None):
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise RuntimeError("Impossible d'ouvrir cette vidéo (format MP4/MOV/AVI/MKV attendu).")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    fps = fps if 1 <= fps <= 60 else 30.0
    players = []
    vcam = None
    try:
        vcam = weechat_swap.open_vcam(size[0], size[1], log) if vcam_on else None
        # Une ou plusieurs sorties : celle de l'appel et, pour s'entendre, celle du PC. L'une peut manquer sans couper l'autre.
        outs = [audio_out] if isinstance(audio_out, str) else list(audio_out or [])
        if outs:
            try:
                import weechat_audio
                pcm = weechat_audio.decode(path)
                if pcm is None:
                    log("Cette vidéo ne contient pas de son.")
                for name in outs if pcm is not None else []:
                    try:
                        players.append(weechat_audio.Player(pcm, name, log))
                    except Exception as exc:
                        log(f"Son indisponible sur {name} : {exc}")
            except Exception as exc:
                log(f"Son indisponible : {exc}")
        log("Diffusion en cours" + (" dans « Weechat Camera »." if vcam else " (aperçu seulement).")
            + (" Son actif." if players else ""))
        delay, start, n = 1.0 / fps, time.perf_counter(), 0
        while not stop_event.is_set():
            ok, frame = cap.read()
            if not ok:
                if not loop:
                    break
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ok, frame = cap.read()
                if not ok:
                    raise RuntimeError("La vidéo ne contient aucune image lisible.")
                for player in players:
                    player.restart()
                start, n = time.perf_counter(), 0
            out = present(frame, size, orientation, fill, background)
            if vcam is not None:
                vcam.send(cv2.cvtColor(out, cv2.COLOR_BGR2RGB))
            if on_frame:
                on_frame(out, fps)
            n += 1
            wait = start + n * delay - time.perf_counter()
            if wait > 0:
                time.sleep(wait)
            elif wait < -1:
                start, n = time.perf_counter(), 0
    finally:
        cap.release()
        for player in players:
            player.close()
        if vcam is not None:
            vcam.close()
        log("Diffusion arrêtée.")
