"""Check advertised formats using the pinned upstream table, never compile or open a call."""
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_camera import add_portrait_formats, dedicated_portrait_camera


# Minimal pinned-source anchors; full source is patched again by build_camera at CI.
SOURCE = '''static struct { int width, height; } _media[] =
{
\t{ 1920, 1080 },
\t{ 1280, 720 },
\t{    0,    0 }, //This slot is used for custom resolutions
};
class CCaptureStream : CSourceStream
{
private:
\tHRESULT FillBuffer();
\tvoid Caps() {
\t\tint count = sizeof(_media)/sizeof(_media[0]);
\t\tint limit = sizeof(_media)/sizeof(_media[0]);
\t\tint iMedia = iPos%(sizeof(_media)/sizeof(_media[0]));
\t\tint bits = sizeof(_media)/sizeof(_media[0]);
\t\tif (pvi == NULL) return E_UNEXPECTED;
\t\tVIDEOINFOHEADER* pvi = (VIDEOINFOHEADER*)(pmt->Format());
\t\tpCaps->MinOutputSize.cx   = 4;
\t\tpCaps->MinOutputSize.cy   = 4;
\t}
};
struct WStringHolder { wchar_t str[256]; };
__inline static WStringHolder GetCaptureSourceNameNum(const wchar_t* pCaptureSourceName, int i)
{
\tWStringHolder res;
\tStringCchPrintfW(res.str, sizeof(res.str)/sizeof(*res.str), (i == 0 ? L"%s" : L"%s #%d"), pCaptureSourceName, i + 1);
\treturn res;
}
int MaxCapNum = (bRegister ? 1 : SharedImageMemory::MAX_CAPNUM);
if (MaxCapNum < 1) MaxCapNum = 1;
RegSetValueExA(hKey, "DevicePath", 0, REG_SZ, (LPBYTE)"foo:bar", (DWORD)sizeof("foo:bar"));
'''


class CameraBuildTests(unittest.TestCase):
    def test_driver_advertises_both_portrait_resolutions_without_removing_landscape(self):
        source = 'static struct { int width, height; } _media[] =\n{\n\t{ 1920, 1080 },\n\t{ 1280, 720 },\n\t{    0,    0 }, //This slot is used for custom resolutions\n};'
        patched = add_portrait_formats(source)
        for dimensions in ('1080, 1920', '720, 1280', '1920, 1080', '1280, 720'):
            self.assertIn(dimensions, patched)
        self.assertLess(patched.index('1920, 1080'), patched.index('1080, 1920'))
        self.assertLess(patched.index('720, 1280'), patched.index('{    0,    0 }'))

    def test_unknown_upstream_source_fails_instead_of_shipping_old_driver(self):
        with self.assertRaises(RuntimeError):
            add_portrait_formats('unknown format table')

    def test_unknown_source_cannot_build_the_dedicated_camera(self):
        with self.assertRaises(RuntimeError):
            dedicated_portrait_camera('unknown source')

    @unittest.skipUnless(shutil.which('g++'), 'Windows CI compiles the full DLL using MSBuild')
    def test_native_format_rules_keep_landscape_and_reject_non_portrait_requests(self):
        patched = dedicated_portrait_camera(add_portrait_formats(SOURCE))
        # Execute the actual generated native helpers, not a Python reimplementation.
        tables = patched.split('class CCaptureStream :', 1)[0]
        helpers = patched.split('private:\n', 1)[1].split('\tHRESULT FillBuffer', 1)[0]
        program = '#include <cassert>\n' + tables + '''
struct Receiver { int slot; int GetCapNum() { return slot; } };
class Formats { public: Receiver* m_pReceiver;
''' + helpers + '''
};
int main() {
    Receiver base{0}, portrait{1}; Formats a{&base}, b{&portrait};
    assert(a.MediaCount() == 6); assert(b.MediaCount() == 3);
    assert(a.AcceptSize(1280,720)); assert(a.AcceptSize(1920,1080));
    assert(!b.AcceptSize(1280,720)); assert(!b.AcceptSize(1920,1080));
    assert(b.AcceptSize(720,1280)); assert(b.AcceptSize(1080,1920));
    assert(b.AcceptSize(540,960)); assert(!b.AcceptSize(720,720));
    assert(_media[0].width == 1920 && _media[0].height == 1080);
    assert(_portraitMedia[0].width == 720 && _portraitMedia[0].height == 1280);
    for (const auto& s : _portraitMedia) assert(s.width * 16 == s.height * 9);
}
'''
        with tempfile.TemporaryDirectory() as tmp:
            source, binary = Path(tmp) / 'rules.cpp', Path(tmp) / 'rules'
            source.write_text(program)
            subprocess.run(['g++', '-std=c++11', str(source), '-o', str(binary)], check=True, capture_output=True)
            subprocess.run([str(binary)], check=True)

    def test_registration_manages_two_slots_with_distinct_name_and_device_path(self):
        patched = dedicated_portrait_camera(add_portrait_formats(SOURCE))
        self.assertIn('int MaxCapNum = 2;', patched)
        self.assertIn('i == 1', patched)
        self.assertIn('L"Weechat Camera Portrait"', patched)
        self.assertIn('"weechat:portrait" : "foo:bar"', patched)
        table = re.search(r'_portraitMedia\[\] = \{(.*?)\};', patched).group(1)
        self.assertEqual(re.findall(r'\{(\d+), (\d+)\}', table), [('720', '1280'), ('1080', '1920'), ('540', '960')])


if __name__ == '__main__':
    unittest.main()