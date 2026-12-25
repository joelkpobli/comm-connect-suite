"""Desktop view of the SAME free website catalogue; imports stay on this device.
Remote catalogue pictures use public site URLs, never a provider or paid generation.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import urllib.request

SITE = "https://www.weechat.online"
BG_NAMES = {"home": "Salons", "office": "Bureaux", "hotel": "Hôtels", "outdoor": "Extérieurs", "other": "Autres"}
AV_NAMES = {"all": "Tous", "f": "Femmes", "m": "Hommes"}
OUTFIT_NAMES = {"all": "Toutes", "pulls": "Pulls", "maillots": "Maillots", "africains": "Africains", "vestes": "Vestes", "chic": "Chic"}
IMAGE_TYPES = (".jpg", ".jpeg", ".png", ".webp")


def user_dir(kind):
    """« Mes avatars » and the imported clothes: copies kept on this PC only."""
    name = "mes-avatars" if kind == "avatars" else "mes-tenues"
    folder = Path(os.environ.get("APPDATA", str(Path.home()))) / "Weechat" / name
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def imports(kind):
    files = [p for p in user_dir(kind).iterdir() if p.suffix.lower() in IMAGE_TYPES]
    files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return [{"id": "mine-" + p.stem, "path": str(p), "name": p.stem.rsplit("-", 1)[0], "mine": True} for p in files]


def save_import(kind, source):
    """Add a picture to the person's own list; the same picture is kept once."""
    data = Path(source).read_bytes()
    digest = hashlib.sha256(data).hexdigest()[:10]
    folder = user_dir(kind)
    for existing in folder.glob("*-" + digest + ".*"):
        return str(existing)
    stem = re.sub(r"[^\w -]", "", Path(source).stem)[:24] or "image"
    target = folder / f"{stem}-{digest}{Path(source).suffix.lower() or '.jpg'}"
    target.write_bytes(data)
    return str(target)


def source_catalogue(root):
    """Read the web JSON and the legacy background literals; keep licence credits and IDs unchanged."""
    root = Path(root)
    folder = root / "src/lib/weechat"
    text = (folder / "persona-catalog.ts").read_text(encoding="utf-8")
    imports = dict(re.findall(r"import (\w+) from '@/([^']+)';", text))
    block = text.split("export const backgrounds = [", 1)[1].split("] as const", 1)[0]
    legacy = []
    for ident, var, tail in re.findall(r"\{ id: '([^']+)', src: (\w+), (.*?) \}", block):
        legacy.append({"id": ident, "url": imports[var], "credit": re.search(r"credit: '([^']+)'", tail).group(1), "local": True,
                       "cat": "home" if ident in ("salon", "villa") else "outdoor"})
    # Avatars: only the normalised real portraits of the web catalogue (no cut-out figures).
    avatars = json.loads((folder / "library-avatars.json").read_text(encoding="utf-8"))
    backgrounds = legacy + json.loads((folder / "library-backgrounds.json").read_text(encoding="utf-8"))
    for entry in backgrounds:
        if "credit" not in entry:
            entry["credit"] = " · ".join(str(entry.get(k, "")) for k in ("source", "title", "author", "license") if entry.get(k))
    outfits = json.loads((folder / "library-outfits.json").read_text(encoding="utf-8"))
    return {"avatars": avatars, "backgrounds": backgrounds, "outfits": outfits}


def catalogue():
    bundle = Path(getattr(sys, "_MEIPASS", Path(__file__).parent)) / "library/catalogue.json"
    if bundle.exists():
        return json.loads(bundle.read_text(encoding="utf-8"))
    return source_catalogue(Path(__file__).resolve().parents[2])


def image_path(entry):
    """Local file of a catalogue picture (downloaded once) or of one of the person's own imports."""
    if entry.get("path"):
        return entry["path"]
    if entry.get("local"):
        base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[2] / "src"))
        return str(base / entry["url"])
    packed = Path(getattr(sys, "_MEIPASS", Path(__file__).parent)) / "library/avatars" / (entry["id"] + ".webp")
    if packed.exists():  # portraits shipped with the installer: shown at once, even offline
        return str(packed)
    cache = Path(os.environ.get("APPDATA", str(Path.home()))) / "Weechat/catalogue"
    cache.mkdir(parents=True, exist_ok=True)
    target = cache / (entry["id"] + ".webp")
    if not target.exists():
        url = entry["url"]
        if url.startswith("/"):
            url = SITE + url
        if not url.startswith("https://"):
            raise ValueError("Catalogue image must use HTTPS")
        request = urllib.request.Request(url, headers={"User-Agent": "Weechat/1.0"})
        with urllib.request.urlopen(request, timeout=20) as response:
            data = response.read(8 * 1024 * 1024 + 1)
        if not data or len(data) > 8 * 1024 * 1024:
            raise ValueError("Image exceeds 8 MB")
        temp = target.with_suffix(".part")
        temp.write_bytes(data)
        temp.replace(target)
    return str(target)


def filtered(entries, category, kind):
    if category == "all":
        return entries
    field = "cat" if kind in ("backgrounds", "outfits") else "g" if category in ("f", "m") else "pose"
    return [e for e in entries if e.get(field) == category]


def bundle(destination, download=False):
    """CI packaging: JSON + the same local images, no duplicated source-of-truth catalogue.
    `download` also ships the catalogue portraits (free site assets) so the app shows them without waiting."""
    import shutil
    root = Path(__file__).resolve().parents[2]
    data = source_catalogue(root)
    dest = Path(destination)
    # Reviewed masks are shipped locally; end users never download a matting model.
    shutil.copytree(Path(__file__).parent / "decor-assets", dest / "decor-assets", dirs_exist_ok=True)
    (dest / "library").mkdir(parents=True, exist_ok=True)
    (dest / "library/catalogue.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    shutil.copyfile(root / "src/lib/weechat/stream-platforms.json", dest / "library/stream-platforms.json")
    for entries in data.values():
        for entry in entries:
            if entry.get("local"):
                out = dest / entry["url"]
                out.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(root / "src" / entry["url"], out)
    if download:
        folder = dest / "library/avatars"
        folder.mkdir(parents=True, exist_ok=True)
        for entry in data["avatars"] + data["outfits"]:
            try:
                request = urllib.request.Request(SITE + entry["url"], headers={"User-Agent": "Weechat/1.0"})
                with urllib.request.urlopen(request, timeout=30) as response:
                    (folder / (entry["id"] + ".webp")).write_bytes(response.read())
            except Exception as error:  # not fatal: the app downloads a missing portrait on first use
                print("portrait non embarqué :", entry["id"], error)


if __name__ == "__main__":
    bundle(sys.argv[1], download=True)


def tile(source, size=84, radius=14, corner=(7, 11, 18), pad=False):
    """Vignette carrée aux coins arrondis du carrousel, cadrée sur le haut du portrait (le visage)."""
    from PIL import Image, ImageDraw, ImageOps
    if pad:  # clothes are shown whole
        square = ImageOps.pad(source.convert("RGB"), (size, size), Image.Resampling.LANCZOS, color=(238, 238, 240))
    else:
        square = ImageOps.fit(source.convert("RGB"), (size, size), Image.Resampling.LANCZOS, centering=(0.5, 0.2))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius, fill=255)
    out = Image.new("RGB", (size, size), corner)
    out.paste(square, (0, 0), mask)
    return out
