"""The Windows catalogue is derived from the web catalogue, including the same credits."""
from pathlib import Path
import json
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_library as L
ROOT = Path(__file__).resolve().parents[3]


class LibraryTests(unittest.TestCase):
    def test_same_avatars_backgrounds_and_licence_credits(self):
        data = L.source_catalogue(ROOT)
        web = ROOT / 'src/lib/weechat'
        self.assertEqual(len(data['avatars']), len(json.loads((web / 'library-avatars.json').read_text())))
        self.assertGreaterEqual(len(data['avatars']), 20)
        self.assertEqual(len(data['backgrounds']), 5 + len(json.loads((web / 'library-backgrounds.json').read_text())))
        self.assertTrue(all(e['credit'] for rows in data.values() for e in rows))
        self.assertFalse(any(e.get('local') for e in data['avatars']))  # real portraits only, no cut-out figures
        self.assertTrue({'f', 'm'} <= {e['g'] for e in data['avatars']})

    def test_category_filter_matches_only_selected_group(self):
        data = L.source_catalogue(ROOT)
        self.assertTrue(L.filtered(data['avatars'], 'f', 'avatars'))
        self.assertTrue(all(e['g'] == 'f' for e in L.filtered(data['avatars'], 'f', 'avatars')))
        self.assertTrue(all(e['cat'] == 'office' for e in L.filtered(data['backgrounds'], 'office', 'backgrounds')))
        self.assertEqual(L.filtered(data['backgrounds'], 'all', 'backgrounds'), data['backgrounds'])

    def test_packaging_includes_legacy_media_without_paid_downloads(self):
        with tempfile.TemporaryDirectory() as path:
            L.bundle(path)
            self.assertTrue((Path(path) / 'decor-assets/manifest.json').is_file())
            self.assertTrue((Path(path) / 'decor-assets/p36764828.png').is_file())
            data = json.loads((Path(path) / 'library/catalogue.json').read_text())
            for rows in data.values():
                for e in rows:
                    if e.get('local'):
                        self.assertTrue((Path(path) / e['url']).is_file())
                    else:
                        self.assertTrue(e['url'].startswith('/__l5e/'))
