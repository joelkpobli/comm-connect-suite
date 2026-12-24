"""Free décor changes: no provider, same avatar pixels, approved masks only."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_decor as D


class DecorTests(unittest.TestCase):
    def test_replace_setting_without_moving_or_redrawing_avatar(self):
        avatar = np.full((60, 100, 3), (10, 20, 30), np.uint8)
        mask = np.zeros((60, 100), np.uint8)
        mask[10:60, 30:70] = 255
        original = avatar.copy()
        first = D.compose(avatar, mask, np.full((200, 300, 3), (200, 100, 0), np.uint8))
        second = D.compose(avatar, mask, np.full((300, 200, 3), (0, 100, 200), np.uint8))
        np.testing.assert_array_equal(first[mask == 255], avatar[mask == 255])
        np.testing.assert_array_equal(second[mask == 255], avatar[mask == 255])
        np.testing.assert_array_equal(first[0, 0], [200, 100, 0])
        np.testing.assert_array_equal(second[0, 0], [0, 100, 200])
        np.testing.assert_array_equal(avatar, original)
        self.assertEqual(first.shape, avatar.shape)

    def test_imports_missing_or_wrong_masks_keep_original(self):
        photo = np.ones((4, 8, 3), np.uint8)
        self.assertIs(D.compose(photo, None, photo), photo)
        self.assertIs(D.compose(photo, np.ones((2, 2), np.uint8), photo), photo)
        self.assertIsNone(D.load_mask(None, photo))
        self.assertIsNone(D.load_mask('not-reviewed', photo))

    def test_exact_source_match_required_and_load_has_no_network(self):
        photo = np.full((4, 8, 3), 12, np.uint8)
        with tempfile.TemporaryDirectory() as path:
            folder = Path(path)
            Image.new('L', (8, 4), 255).save(folder / 'mask.png')
            (folder / 'manifest.json').write_text(json.dumps({'reviewed': {'sha256_rgb': D.fingerprint(photo), 'mask': 'mask.png'}}))
            with patch('urllib.request.urlopen') as network:
                self.assertIsNotNone(D.load_mask('reviewed', photo, folder))
                self.assertIsNone(D.load_mask('reviewed', photo + 1, folder))
                network.assert_not_called()

    def test_shipped_masks_are_reviewed_and_not_the_rejected_cuisine(self):
        manifest = json.loads((D.assets() / 'manifest.json').read_text())
        self.assertIn('p36764828', manifest)
        self.assertNotIn('p36698298', manifest)
        for entry in manifest.values():
            self.assertTrue((D.assets() / entry['mask']).is_file())


if __name__ == '__main__':
    unittest.main()