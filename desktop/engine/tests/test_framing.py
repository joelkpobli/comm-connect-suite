"""True portrait/landscape frames, filled without distortion."""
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

    def test_steadying_calms_flicker_without_delaying_a_gesture(self):
        rng = np.random.default_rng(3)
        still = np.full((540, 960, 3), 120, np.uint8)
        flicker = np.clip(still.astype(np.int16) + rng.integers(-4, 5, still.shape), 0, 255).astype(np.uint8)
        out = weechat_cloud.steady(still, flicker)
        self.assertLess(np.abs(out.astype(int) - 120).mean(), np.abs(flicker.astype(int) - 120).mean() * 0.7)   # scintillement réduit
        moved = still.copy()
        moved[200:340, 400:560] = 255                                      # une main entre dans l'image
        out = weechat_cloud.steady(still, moved)
        self.assertGreater(int(out[270, 480].min()), 250)                  # le geste est montré tout de suite, sans fantôme
        self.assertEqual(int(out[50, 50, 0]), 120)
        self.assertIs(weechat_cloud.steady(None, moved), moved)            # première image : rien à stabiliser
        self.assertIs(weechat_cloud.steady(still[:270], moved), moved)     # cadrage changé : on repart de l'image neuve

    def test_raw_avatar_pictures_keep_their_colours(self):
        # Y=129, U=105, V=160 : les deux dispositions de pixels, avec les couleurs HD puis standard.
        luma = bytes([129]) * 8
        layouts = {0: luma + bytes([105]) * 2 + bytes([160]) * 2, 1: luma + bytes([105, 160]) * 2}
        for kind, pixels in layouts.items():
            for color, bgr in ((1, (83, 119, 189)), (0, (85, 115, 183))):
                out = weechat_cloud.decode_picture(bytes([2, kind, color, 0, 4, 0, 2]) + pixels)
                self.assertEqual(out.shape, (2, 4, 3))
                self.assertLessEqual(int(np.abs(out.astype(int) - bgr).max()), 2, (kind, color, out[0, 0]))
            self.assertIsNone(weechat_cloud.decode_picture(bytes([2, kind, 0, 0, 4, 0, 2]) + pixels[:-1]))   # image tronquée

    def test_matching_frame_is_untouched(self):
        img = np.random.default_rng(1).integers(0, 255, (720, 1280, 3), dtype=np.uint8)
        for fill in (False, True):
            self.assertIs(weechat_cloud.compose(img, HD, fill), img)

    def test_camera_sizes_are_formats_the_driver_offers(self):
        # Le pilote ne propose que des formats horizontaux ; 1280×720 et 1920×1080 en font partie.
        self.assertEqual(set(weechat_studio.SIZES.values()), {(1280, 720), (1920, 1080)})
        self.assertEqual(weechat_cloud.CAMERA_SIZE, (1280, 720))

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


class HighDefinition(unittest.TestCase):
    def test_supported_hd_sizes_and_no_crop_for_landscape(self):
        self.assertEqual(weechat_cloud.CAMERA_SIZES, {'720p': (1280, 720), '1080p': (1920, 1080)})
        for size in weechat_cloud.CAMERA_SIZES.values():
            w, h = size
            image = np.full((h, w, 3), 100, np.uint8)
            image[:, :30] = (0, 0, 255); image[:, -30:] = (255, 0, 0)
            out = weechat_cloud.present(image, size, fill=True)
            np.testing.assert_array_equal(out, image)

    def test_background_snapshot_is_a_jpeg_without_modifying_original(self):
        import base64
        source = np.full((400, 700, 3), 125, np.uint8)
        before = source.copy()
        encoded = weechat_cloud.encode_background(source)
        decoded = cv2.imdecode(np.frombuffer(base64.b64decode(encoded), np.uint8), cv2.IMREAD_COLOR)
        self.assertEqual(decoded.shape, (720, 1280, 3))
        np.testing.assert_array_equal(source, before)


class Apercu(unittest.TestCase):
    def test_photo_illisible_ne_bloque_pas(self):
        self.assertIsNone(weechat_cloud.read_image(str(Path(tempfile.gettempdir()) / "absent-weechat.jpg")))



class PortraitPresentation(unittest.TestCase):
    def test_portrait_is_a_true_vertical_frame_without_distortion(self):
        out = weechat_cloud.present(vertical(), HD, "portrait", fill=False)
        self.assertEqual(out.shape, (1280, 720, 3))
        w, h = disc_box(out)
        self.assertLess(abs(w - h), 4)
        self.assertGreater(out[20, 640, 2], 200)
        self.assertGreater(out[1260, 360, 0], 200)

    def test_background_changes_only_borders_not_subject_or_original_scene(self):
        bg = np.full((720, 1280, 3), (0, 200, 0), np.uint8)
        source = np.full((360, 640, 3), (0, 0, 255), np.uint8)
        out = weechat_cloud.present(source, HD, "portrait", background=bg)
        self.assertEqual(out[30, 360].tolist(), [0, 200, 0])
        self.assertGreater(out[640, 360, 2], 200)
        self.assertEqual(bg[360, 640].tolist(), [0, 200, 0])

    def test_landscape_without_new_settings_keeps_existing_output(self):
        np.testing.assert_array_equal(weechat_cloud.present(vertical(), HD), weechat_cloud.compose(vertical(), HD))

    def test_loop_emits_true_portrait_size(self):
        sent = []
        with tempfile.TemporaryDirectory() as folder:
            path = str(Path(folder) / 'clip.avi')
            writer = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*'MJPG'), 30, (360, 640))
            writer.write(vertical()); writer.release()
            weechat_studio.play(path, types.SimpleNamespace(is_set=lambda: False), on_frame=lambda img, fps: sent.append(img),
                                loop=False, vcam_on=False, size=HD, orientation='portrait', log=lambda *_: None)
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0].shape, (1280, 720, 3))
        w, h = disc_box(sent[0])
        self.assertLess(abs(w - h), 5)

    def test_portrait_fill_has_no_borders_at_both_resolutions(self):
        source = np.full((540, 960, 3), (45, 90, 180), np.uint8)
        for size, shape in ((HD, (1280, 720, 3)), ((1920, 1080), (1920, 1080, 3))):
            out = weechat_cloud.present(source, size, "portrait", fill=True)
            self.assertEqual(out.shape, shape)
            self.assertTrue((out == (45, 90, 180)).all())
            self.assertEqual(weechat_cloud.output_size(size, "portrait"), (shape[1], shape[0]))

    def test_webcam_frame_is_filled_without_side_bars(self):
        # Phone held upright as a webcam: the picture arrives inside a wide frame with black bars on both sides.
        frame = np.zeros((720, 1280, 3), np.uint8)
        frame[:, 370:910] = vertical()[:, :, ::-1].repeat(2, axis=0)[:720].repeat(2, axis=1)[:, :540] // 2 + 60
        cut = weechat_cloud.trim_bars(frame)
        self.assertLess(abs(cut.shape[1] - 540), 45)
        shown = weechat_cloud.cover(cut, (306, 172), top=0.3)
        self.assertEqual(shown.shape, (172, 306, 3))
        self.assertGreater(int(shown.max(axis=2).min()), 24)          # no black column or row is left
        # A dark room or an ordinary picture is never cropped.
        self.assertEqual(weechat_cloud.trim_bars(np.full((480, 640, 3), 6, np.uint8)).shape, (480, 640, 3))
        self.assertEqual(weechat_cloud.trim_bars(np.full((480, 640, 3), 120, np.uint8)).shape, (480, 640, 3))


if __name__ == '__main__':
    unittest.main()
