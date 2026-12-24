"""Check advertised formats using the pinned upstream table, never compile or open a call."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_camera import add_portrait_formats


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


if __name__ == '__main__':
    unittest.main()