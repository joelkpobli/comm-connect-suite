"""Weechat Swap Live — préparation des images : portrait d'avatar envoyé au site et mise au
format standard des images reçues avant Weechat Camera. La liaison elle-même est dans weechat_vidu.py."""
import base64
import cv2, numpy as np

CAMERA_SIZE = (960, 540)  # format standard : WhatsApp, Zoom et Meet refusent les tailles inhabituelles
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


def compose(bgr, size, fill=False):
    """Weechat Camera est toujours horizontale : soit l'image entière (bords floutés), soit le cadre rempli."""
    return fill_canvas(bgr, size) if fill else fit_canvas(bgr, size)


def present(bgr, size, orientation="landscape", fill=False, background=None):
    """Portrait content INSIDE the supported landscape camera; optional border art, not segmentation."""
    W, H = size
    content = (max(2, round(H * 9 / 16)), H) if orientation == "portrait" else size
    inner = compose(bgr, content, fill)
    if content == size and background is None:
        return inner
    if background is not None:
        canvas = fill_canvas(background, size).copy()
    else:
        canvas = fit_canvas(bgr, size).copy()
    # A selected image changes only the unoccupied borders, never the person or scene.
    if orientation == "portrait":
        x = (W - content[0]) // 2
        canvas[:, x:x + content[0]] = inner
    elif not fill and background is not None:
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


def inset(main, small, share=0.26, margin=10):
    """Aperçu du logiciel : la webcam réelle en vignette en haut à gauche de la grande image, jamais envoyée aux appels."""
    out = main.copy()
    H, W = out.shape[:2]
    h, w = small.shape[:2]
    tw = max(2, int(W * share))
    th = max(2, int(h * tw / w))
    if th > H - 2 * margin:
        th = max(2, H - 2 * margin); tw = max(2, int(w * th / h))
    if tw + margin > W or th + margin > H or margin < 0:
        return out
    out[margin:margin + th, margin:margin + tw] = cv2.resize(small, (tw, th), interpolation=cv2.INTER_AREA)
    cv2.rectangle(out, (margin, margin), (margin + tw - 1, margin + th - 1), (254, 181, 25), 2)
    return out
