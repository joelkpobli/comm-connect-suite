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


def dedicated_portrait_camera(source):
    """Slot 0 keeps its identity/formats; slot 1 has its own name, memory and 9:16 caps.

    pyvirtualcam 0.12 resolves the registered name to this upstream CLSID slot.
    Keep those GUIDs and the shared-memory protocol unchanged.
    """
    def replace(old, new, count=1):
        nonlocal source
        if source.count(old) != count:
            raise RuntimeError("Unity Capture source changed; refusing an unverified portrait driver.")
        source = source.replace(old, new)

    replace('static struct { int width, height; } _media[] =',
            'struct MediaSize { int width, height; };\nstatic MediaSize _media[] =')
    replace('class CCaptureStream :',
            'static const MediaSize _portraitMedia[] = { {720, 1280}, {1080, 1920}, {540, 960} };\n\nclass CCaptureStream :')
    replace('private:\n\tHRESULT FillBuffer', '''private:
	bool IsPortrait() const { return m_pReceiver->GetCapNum() == 1; }
	int MediaCount() const { return IsPortrait() ? sizeof(_portraitMedia)/sizeof(_portraitMedia[0]) : sizeof(_media)/sizeof(_media[0]); }
	bool AcceptSize(int w, int h) const {
		if (!IsPortrait()) return true;
		for (const auto& size : _portraitMedia) if (size.width == w && size.height == h) return true;
		return false;
	}
	HRESULT FillBuffer''')
    # All cap counts and indexes must use the selected slot's table (both RGB/RGBA).
    replace('sizeof(_media)/sizeof(_media[0])', 'MediaCount()', 5)
    # Restore the global-table count in the helper itself, not a recursive call.
    replace('sizeof(_portraitMedia)/sizeof(_portraitMedia[0]) : MediaCount()',
            'sizeof(_portraitMedia)/sizeof(_portraitMedia[0]) : sizeof(_media)/sizeof(_media[0])')
    replace('int iMedia = iPos%',
            'const MediaSize* _media = IsPortrait() ? _portraitMedia : ::_media;\n\t\tint iMedia = iPos%')
    replace('if (pvi == NULL) return E_UNEXPECTED;',
            'if (pvi == NULL) return E_UNEXPECTED;\n\t\tif (!AcceptSize(pvi->bmiHeader.biWidth, pvi->bmiHeader.biHeight)) return E_INVALIDARG;')
    replace('VIDEOINFOHEADER* pvi = (VIDEOINFOHEADER*)(pmt->Format());',
            'VIDEOINFOHEADER* pvi = (VIDEOINFOHEADER*)(pmt->Format());\n\t\tif (!pvi || !AcceptSize(pvi->bmiHeader.biWidth, pvi->bmiHeader.biHeight)) return E_INVALIDARG;')
    replace('pCaps->MinOutputSize.cx   = 4;', 'pCaps->MinOutputSize.cx   = IsPortrait() ? pvi->bmiHeader.biWidth : 4;')
    replace('pCaps->MinOutputSize.cy   = 4;', 'pCaps->MinOutputSize.cy   = IsPortrait() ? pvi->bmiHeader.biHeight : 4;')
    replace('WStringHolder res;\n\tStringCchPrintfW',
            'WStringHolder res;\n\tif (i == 1) { StringCchCopyW(res.str, 256, L"Weechat Camera Portrait"); return res; }\n\tStringCchPrintfW')
    replace('int MaxCapNum = (bRegister ? 1 : SharedImageMemory::MAX_CAPNUM);', 'int MaxCapNum = 2;')
    # Only manage Weechat's two slots, including uninstall, not unrelated Unity slots.
    replace('if (MaxCapNum < 1) MaxCapNum = 1;', 'MaxCapNum = 2;')
    replace('RegSetValueExA(hKey, "DevicePath", 0, REG_SZ, (LPBYTE)"foo:bar", (DWORD)sizeof("foo:bar"));',
            'const char* devicePath = (i == 1 ? "weechat:portrait" : "foo:bar");\n\t\t\t\t\tRegSetValueExA(hKey, "DevicePath", 0, REG_SZ, (LPBYTE)devicePath, (DWORD)strlen(devicePath) + 1);')
    return source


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
    path.write_text(dedicated_portrait_camera(add_portrait_formats(source)), encoding="utf-8")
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