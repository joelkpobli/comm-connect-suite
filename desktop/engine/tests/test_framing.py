"""Cadrage des images envoyées à Weechat Camera : toujours un cadre horizontal standard, jamais déformé."""
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
with patch.dict(sys.modules, {"weechat_swap": types.ModuleType("weechat_swap")}):
    import weechat_cloud
    import weechat_studio

HD = (1280, 720)


def vertical():
    """Image verticale 360×640 : moitié haute rouge, moitié basse bleue, disque blanc au centre."""
    img = np.zeros((640, 360, 3), np.uint8)
    img[:320] = (0, 0, 255)
    img[320:] = (255, 0, 0)
    cv2.circle(img, (180, 320), 100, (255, 255, 255), -1)
    return img


def disc_box(out):
    ys, xs = np.where((out > 235).all(axis=2))
    return xs.max() - xs.min() + 1, ys.max() - ys.min() + 1


class FramingTests(unittest.TestCase):
    def test_whole_vertical_video_is_centred_without_distortion(self):
        out = weechat_cloud.compose(vertical(), HD, fill=False)
        self.assertEqual(out.shape, (720, 1280, 3))
        w, h = disc_box(out)
        self.assertLess(abs(w - h), 4)                 # le disque reste rond
        self.assertLess(abs(h - 225), 6)               # 200 px × 720/640
        self.assertGreater(out[20, 640, 2], 200)       # haut de la vidéo visible (rouge)
        self.assertGreater(out[700, 640, 0], 200)      # bas de la vidéo visible (bleu)
        self.assertLess(int(out[360, 40].max()), 200)  # bords : fond flouté assombri, pas la vidéo

    def test_fill_covers_the_frame_without_bars_or_distortion(self):
        out = weechat_cloud.compose(vertical(), HD, fill=True)
        self.assertEqual(out.shape, (720, 1280, 3))
        w, h = disc_box(out)
        self.assertLess(abs(w - h), 6)
        self.assertLess(abs(h - 711), 10)              # 200 px × 1280/360
        self.assertGreater(int(out[5, 5].max()), 200)  # coin rempli par la vidéo, aucune bande

    def test_matching_frame_is_untouched(self):
        img = np.random.default_rng(1).integers(0, 255, (720, 1280, 3), dtype=np.uint8)
        for fill in (False, True):
            self.assertIs(weechat_cloud.compose(img, HD, fill), img)

    def test_camera_sizes_are_formats_the_driver_offers(self):
        # Le pilote ne propose que des formats horizontaux ; 1280×720 et 1920×1080 en font partie.
        self.assertEqual(set(weechat_studio.SIZES.values()), {(1280, 720), (1920, 1080)})
        self.assertEqual(weechat_cloud.CAMERA_SIZE, (960, 540))

    def test_advice_names_the_shape(self):
        self.assertIn("verticale 1080×1920", weechat_studio.advice(1080, 1920))
        self.assertIn("résolution faible", weechat_studio.advice(640, 360))
        self.assertIn("adapté aux appels", weechat_studio.advice(1920, 1080))

    def test_loop_sends_the_chosen_size_and_framing(self):
        sent = []
        with tempfile.TemporaryDirectory() as folder:
            path = str(Path(folder) / "clip.avi")
            writer = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*"MJPG"), 30, (360, 640))
            for _ in range(3):
                writer.write(vertical())
            writer.release()
            self.assertEqual(weechat_studio.video_size(path), (360, 640))
            for size in ((1280, 720), (1920, 1080)):
                weechat_studio.play(path, types.SimpleNamespace(is_set=lambda: False), log=lambda *_: None,
                                    on_frame=lambda img, fps: sent.append(img.shape), loop=False, vcam_on=False,
                                    size=size, fill=True)
        self.assertEqual(sent, [(720, 1280, 3)] * 3 + [(1080, 1920, 3)] * 3)


class Apercu(unittest.TestCase):
    def test_vignette_webcam_en_haut_a_gauche_sans_toucher_l_image_envoyee(self):
        avatar = np.zeros((540, 720, 3), np.uint8)
        webcam = np.full((480, 640, 3), 200, np.uint8)
        out = weechat_cloud.inset(avatar, webcam)
        self.assertEqual(out.shape, avatar.shape)
        self.assertEqual(int(avatar.max()), 0)                 # l'image d'origine n'est pas modifiée
        self.assertGreater(int(out[60, 60].min()), 150)        # vignette en haut à gauche
        self.assertEqual(int(out[500, 700].max()), 0)          # le reste de l'avatar est intact

    def test_photo_illisible_ne_bloque_pas(self):
        self.assertIsNone(weechat_cloud.read_image(str(Path(tempfile.gettempdir()) / "absent-weechat.jpg")))


if __name__ == "__main__":
    unittest.main()

class PortraitPresentation(unittest.TestCase):
    def test_portrait_is_vertical_content_in_supported_horizontal_camera(self):
        out = weechat_cloud.present(vertical(), HD, "portrait", fill=False)
        self.assertEqual(out.shape, (720, 1280, 3))
        w, h = disc_box(out)
        self.assertLess(abs(w - h), 4)
        self.assertGreater(out[20, 640, 2], 200)
        self.assertGreater(out[700, 640, 0], 200)

    def test_background_changes_only_borders_not_subject_or_original_scene(self):
        bg = np.full((720, 1280, 3), (0, 200, 0), np.uint8)
        out = weechat_cloud.present(vertical(), HD, "portrait", background=bg)
        self.assertEqual(out[360, 30].tolist(), [0, 200, 0])
        self.assertGreater(out[30, 640, 2], 200)
        self.assertGreater(out[700, 640, 0], 200)
        self.assertEqual(bg[360, 640].tolist(), [0, 200, 0])

    def test_landscape_without_new_settings_keeps_existing_output(self):
        np.testing.assert_array_equal(weechat_cloud.present(vertical(), HD), weechat_cloud.compose(vertical(), HD))

    def test_loop_emits_portrait_layout_in_landscape_size(self):
        sent = []
        with tempfile.TemporaryDirectory() as folder:
            path = str(Path(folder) / 'clip.avi')
            writer = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*'MJPG'), 30, (360, 640))
            writer.write(vertical()); writer.release()
            weechat_studio.play(path, types.SimpleNamespace(is_set=lambda: False), on_frame=lambda img, fps: sent.append(img),
                                loop=False, vcam_on=False, size=HD, orientation='portrait', log=lambda *_: None)
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0].shape, (720, 1280, 3))
        w, h = disc_box(sent[0])
        self.assertLess(abs(w - h), 5)
