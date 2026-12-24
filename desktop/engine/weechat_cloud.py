"""Weechat Swap Live — préparation des images : portrait d'avatar envoyé au site et mise au
format standard des images reçues avant Weechat Camera. La liaison elle-même est dans weechat_vidu.py."""
import base64
import cv2, numpy as np

CAMERA_SIZES = {"720p": (1280, 720), "1080p": (1920, 1080)}  # formats horizontaux du pilote
CAMERA_SIZE = CAMERA_SIZES["720p"]
NOT_BILLED = " Aucun point n'a été débité."


def output_size(size, orientation="landscape"):
    """One true output aspect ratio, shared by preview, playback and virtual camera."""
    w, h = size
    return (min(w, h), max(w, h)) if orientation == "portrait" else (max(w, h), min(w, h))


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


def encode_background(image):
    """Snapshot the chosen background before opening the call. No local segmentation or fake preview."""
    if image is None or image.size == 0:
        raise RuntimeError("Arrière-plan illisible : choisissez une autre image. Aucun point débité.")
    picture = fill_canvas(image, (1280, 720))
    return base64.b64encode(cv2.imencode(".jpg", picture, [cv2.IMWRITE_JPEG_QUALITY, 90])[1]).decode()


def scale(bgr, w, h):
    """Réduction nette (moyenne des pixels) ou agrandissement doux : jamais de pixels grossis."""
    shrink = w < bgr.shape[1] or h < bgr.shape[0]
    return cv2.resize(bgr, (w, h), interpolation=cv2.INTER_AREA if shrink else cv2.INTER_CUBIC)


def fill_canvas(bgr, size):
    """Remplit tout le cadre de la caméra : l'image est agrandie puis recadrée au centre, sans bandes."""
    W, H = size
    h, w = bgr.shape[:2]
    if (w, h) == (W, H):
        return bgr
    k = max(W / w, H / h)
    big = scale(bgr, max(W, int(w * k + 0.5)), max(H, int(h * k + 0.5)))
    y, x = (big.shape[0] - H) // 2, (big.shape[1] - W) // 2
    return big[y:y + H, x:x + W]


def trim_bars(bgr):
    """Retire les bandes noires latérales qu'une webcam ajoute elle-même (téléphone tenu debout, capteur 4:3)."""
    h, w = bgr.shape[:2]
    lit = np.flatnonzero(bgr[::8].max(axis=2).mean(axis=0) > 24)   # colonne par colonne : aucun liseré noir ne reste au bord
    if lit.size == 0:
        return bgr
    x1, x2 = int(lit[0]), int(lit[-1]) + 1
    # seulement de vraies bandes : une pièce sombre ou un vêtement noir ne doivent pas rogner l'image
    return bgr[:, x1:x2] if w * 0.3 <= x2 - x1 <= w * 0.94 else bgr


def cover(bgr, size, top=0.5):
    """Remplit tout le cadre sans bandes ; `top` place la partie gardée en hauteur (0 = haut de l'image, 0.5 = centre)."""
    W, H = size
    h, w = bgr.shape[:2]
    k = max(W / w, H / h)
    big = scale(bgr, max(W, int(w * k + 0.5)), max(H, int(h * k + 0.5)))
    y, x = int((big.shape[0] - H) * top), (big.shape[1] - W) // 2
    return big[y:y + H, x:x + W]


# Conversion YUV → BGR des images reçues en pixels bruts : (luminance, V→rouge, U→vert, V→vert, U→bleu, noir).
_YUV = {0: (1.164383, 1.596027, 0.391762, 0.812968, 2.017232, 16),   # BT.601, plage vidéo
        1: (1.164383, 1.792741, 0.213249, 0.532909, 2.112402, 16),   # BT.709, plage vidéo
        2: (1.0, 1.402, 0.344136, 0.714136, 1.772, 0),               # BT.601, plage complète
        3: (1.0, 1.5748, 0.187324, 0.468124, 1.8556, 0)}             # BT.709, plage complète


def decode_picture(data):
    """Image d'avatar envoyée par la fenêtre de liaison : pixels bruts (0x02, format, couleurs, largeur, hauteur) ou JPEG.
    Renvoie une image BGR, ou None si le message est incomplet."""
    if data[:1] != b"\x02":
        return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if len(data) < 7:
        return None
    kind, color = data[1], data[2]
    w, h = int.from_bytes(data[3:5], "big"), int.from_bytes(data[5:7], "big")
    size = w * h * 3 // 2
    if kind not in (0, 1) or color not in _YUV or not w or not h or w % 2 or h % 2 or len(data) - 7 != size:
        return None
    yuv = np.frombuffer(data, np.uint8, size, 7)
    if color == 0:
        return cv2.cvtColor(yuv.reshape(h * 3 // 2, w), cv2.COLOR_YUV2BGR_NV12 if kind else cv2.COLOR_YUV2BGR_I420)
    y, chroma = yuv[:w * h].reshape(h, w), yuv[w * h:]
    if kind:
        uv = chroma.reshape(h // 2, w // 2, 2)
        u, v = uv[:, :, 0], uv[:, :, 1]
    else:
        u, v = chroma[:w * h // 4].reshape(h // 2, w // 2), chroma[w * h // 4:].reshape(h // 2, w // 2)
    full = cv2.merge([y] + [cv2.resize(p, (w, h), interpolation=cv2.INTER_LINEAR) for p in (u, v)])
    ky, rv, gu, gv, bu, black = _YUV[color]
    matrix = np.float32([[ky, bu, 0, -ky * black - 128 * bu],
                         [ky, -gu, -gv, -ky * black + 128 * (gu + gv)],
                         [ky, 0, rv, -ky * black - 128 * rv]])
    return cv2.transform(full, matrix)


def steady(prev, new, weight=0.5, calm=6, moving=20):
    """Stabilise l'image d'avatar : les zones qui ne bougent presque pas gardent une part de l'image précédente
    (peau et décor cessent de scintiller), les zones en mouvement prennent l'image neuve telle quelle —
    donc aucun retard sur les gestes et aucune image fantôme."""
    if prev is None or prev.shape != new.shape:
        return new
    h, w = new.shape[:2]
    small = (max(1, w // 4), max(1, h // 4))
    change = cv2.absdiff(cv2.resize(new, small, interpolation=cv2.INTER_AREA), cv2.resize(prev, small, interpolation=cv2.INTER_AREA))
    change = cv2.blur(cv2.max(cv2.max(change[:, :, 0], change[:, :, 1]), change[:, :, 2]), (3, 3)).astype(np.float32)
    keep = cv2.resize(weight * np.clip((moving - change) / (moving - calm), 0, 1), (w, h), interpolation=cv2.INTER_LINEAR)
    return cv2.blendLinear(prev, new, keep, 1 - keep)


def compose(bgr, size, fill=False):
    """Weechat Camera est toujours horizontale : soit l'image entière (bords floutés), soit le cadre rempli."""
    return fill_canvas(bgr, size) if fill else fit_canvas(bgr, size)


def present(bgr, size, orientation="landscape", fill=False, background=None):
    """True portrait/landscape output. Optional border art is never person segmentation."""
    size = output_size(size, orientation)
    W, H = size
    content = size
    inner = compose(bgr, content, fill)
    if content == size and background is None:
        return inner
    if background is not None:
        canvas = fill_canvas(background, size).copy()
    else:
        canvas = fit_canvas(bgr, size).copy()
    # A selected image changes only the unoccupied borders, never the person or scene.
    if not fill and background is not None:
        h, w = bgr.shape[:2]
        k = min(W / w, H / h)
        fw, fh = min(W, max(1, round(w * k))), min(H, max(1, round(h * k)))
        x, y = (W - fw) // 2, (H - fh) // 2
        canvas[y:y + fh, x:x + fw] = scale(bgr, fw, fh)
    else:
        canvas = inner
    return canvas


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
    canvas[y:y + fh, x:x + fw] = scale(bgr, fw, fh)
    return canvas


def read_image(path):
    """Photo lue par ses octets (chemins Windows accentués) ; None si le fichier est illisible."""
    try:
        data = np.fromfile(path, dtype=np.uint8)
        return cv2.imdecode(data, cv2.IMREAD_COLOR) if data.size else None
    except (OSError, ValueError, cv2.error):
        return None
