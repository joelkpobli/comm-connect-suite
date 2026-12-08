"""Lecture réelle des photos, y compris les chemins Unicode Windows."""
import base64
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
# Aucun accès à une webcam ou au pilote Windows pour tester la lecture.
with patch.dict(sys.modules, {"weechat_swap": types.ModuleType("weechat_swap")}):
    import weechat_cloud


class AvatarImageTests(unittest.TestCase):
    def test_photo_in_accented_and_unicode_path(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / "Téléchargements" / "Éléonore 用户"
            folder.mkdir(parents=True)
            image = np.full((48, 64, 3), (30, 100, 200), dtype=np.uint8)
            ok, encoded = cv2.imencode(".png", image)
            self.assertTrue(ok)
            for name in ("photo.png", "été 日本.png"):
                with self.subTest(name=name):
                    path = folder / name
                    path.write_bytes(encoded.tobytes())
                    # Reproduit l'ancien lecteur Windows incapable de lire ce chemin.
                    with patch.object(cv2, "imread", return_value=None):
                        result = weechat_cloud.encode_avatar(str(path))
                    decoded = cv2.imdecode(
                        np.frombuffer(base64.b64decode(result), dtype=np.uint8),
                        cv2.IMREAD_COLOR,
                    )
                    self.assertIsNotNone(decoded)
                    self.assertEqual(decoded.shape, (48, 64, 3))
                    np.testing.assert_allclose(decoded[24, 32], image[24, 32], atol=3)

    def test_missing_empty_and_corrupt_files_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            (folder / "empty.png").write_bytes(b"")
            (folder / "corrupt.png").write_bytes(b"not an image")
            for name in ("missing.png", "empty.png", "corrupt.png"):
                with self.subTest(name=name):
                    with self.assertRaises(RuntimeError):
                        weechat_cloud.encode_avatar(str(folder / name))


if __name__ == "__main__":
    unittest.main()