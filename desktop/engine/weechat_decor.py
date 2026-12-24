"""Free still previews using reviewed, bundled masks. No model, network or camera.

The original photo stays the call reference. A mask is used only when its exact
decoded RGB fingerprint matches; imports and changed catalogue photos fail safe.
"""
import hashlib
import json
from pathlib import Path
import sys

import cv2
import numpy as np
from PIL import Image


def assets():
    return Path(getattr(sys, "_MEIPASS", Path(__file__).parent)) / "decor-assets"


def fingerprint(bgr):
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    return hashlib.sha256(rgb.tobytes()).hexdigest()


def load_mask(ident, bgr, folder=None):
    """Only explicitly reviewed masks, never infer an import's identity from its name."""
    if not ident or bgr is None:
        return None
    folder = Path(folder) if folder is not None else assets()
    try:
        entry = json.loads((folder / "manifest.json").read_text(encoding="utf-8")).get(ident)
        if not entry or entry["sha256_rgb"] != fingerprint(bgr):
            return None
        filename = entry["mask"]
        if Path(filename).name != filename:
            return None
        with Image.open(folder / filename) as image:
            mask = np.array(image.convert("L"))
        return mask if mask.shape == bgr.shape[:2] else None
    except (OSError, ValueError, KeyError, TypeError):
        return None


def compose(bgr, mask, background):
    """Keep avatar coordinates and opaque pixels intact; replace only its setting.

Crop the décor to a close camera view, not a room seen from far away. Framing
the resulting still is left to the same portrait/landscape presenter as before.
"""
    if mask is None or background is None or mask.shape != bgr.shape[:2]:
        return bgr
    h, w = bgr.shape[:2]
    bh, bw = background.shape[:2]
    cw, ch = max(1, round(bw * .66)), max(1, round(bh * .66))
    x, y = (bw - cw) // 2, (bh - ch) // 2
    close = background[y:y + ch, x:x + cw]
    scale = max(w / cw, h / ch)
    enlarged = cv2.resize(close, (max(w, round(cw * scale)), max(h, round(ch * scale))), interpolation=cv2.INTER_LANCZOS4)
    x, y = (enlarged.shape[1] - w) // 2, (enlarged.shape[0] - h) // 2
    backdrop = enlarged[y:y + h, x:x + w]
    alpha = mask.astype(np.float32)[:, :, None] / 255
    return np.rint(bgr * alpha + backdrop * (1 - alpha)).astype(np.uint8)