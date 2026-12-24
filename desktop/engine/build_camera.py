"""Build the existing Unity Capture driver with advertised portrait formats.

Keep the same identity/shared-memory protocol. Never fall back to the old DLL
when compilation fails: a portrait sender with a landscape-only driver stretches.
Upstream sources and their licence are pinned to one reviewed revision.
"""
from pathlib import Path
import shutil
import subprocess
import urllib.request

REVISION = "3ed54c325e0ad71afcf4f246c07e5e17b3d7f2d2"


def add_portrait_formats(source):
    anchor = "static struct { int width, height; } _media[] =\n{"
    if source.count(anchor) != 1:
        raise RuntimeError("Unity Capture format table changed; refusing an unverified driver.")
    # Preserve the default landscape mode and keep the custom-size slot last.
    custom = "\t{    0,    0 }, //This slot is used for custom resolutions"
    if source.count(custom) != 1:
        raise RuntimeError("Unity Capture custom-size slot changed; refusing an unverified driver.")
    return source.replace(custom, "\t{ 1080, 1920 }, //Weechat 9:16\n\t{ 720, 1280 }, //Weechat 9:16\n\t{ 540, 960 }, //Weechat 9:16\n" + custom, 1)


def build():
    folder = Path("build-assets/camera-source")
    folder.mkdir(parents=True, exist_ok=True)
    base = f"https://raw.githubusercontent.com/schellingb/UnityCapture/{REVISION}/"
    for name in ("UnityCaptureFilter.cpp", "UnityCaptureFilter.vcxproj", "UnityCaptureFilter.def", "streams.cpp", "streams.h", "shared.inl"):
        urllib.request.urlretrieve(base + "Source/" + name, folder / name)
    path = folder / "UnityCaptureFilter.cpp"
    source = path.read_text(encoding="utf-8-sig")
    licence = source.split('*/', 1)[0] + '*/\n'
    (folder / "UPSTREAM-LICENCE.md").write_text(licence, encoding="utf-8")
    path.write_text(add_portrait_formats(source), encoding="utf-8")
    destination = Path("build-assets/vcam")
    destination.mkdir(parents=True, exist_ok=True)
    for platform, suffix in (("x64", "64"), ("Win32", "32")):
        subprocess.run(["msbuild", str(folder / "UnityCaptureFilter.vcxproj"), "/m:2", "/p:Configuration=Release",
                        f"/p:Platform={platform}", "/p:PlatformToolset=v143", "/p:WindowsTargetPlatformVersion=10.0"], check=True)
        dll = folder / f"Build/Release-UnityCaptureFilter{suffix}/UnityCaptureFilter{suffix}.dll"
        shutil.copy2(dll, destination / dll.name)
    shutil.copy2(folder / "UPSTREAM-LICENCE.md", destination / "UnityCapture-Licence.md")


if __name__ == "__main__":
    build()