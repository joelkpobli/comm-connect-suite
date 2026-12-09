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
