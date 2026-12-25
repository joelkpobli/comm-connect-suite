"""Diffusion en direct : une vraie diffusion locale vers deux récepteurs, sans compte ni plateforme.
Run: python desktop/engine/tests/test_stream.py
"""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_stream as S

FF = shutil.which("ffmpeg")


class RulesTests(unittest.TestCase):
    def test_destination_needs_a_platform_address_and_a_key(self):
        self.assertEqual(S.endpoint("rtmp://a.rtmp.youtube.com/live2/", " abcd-1234 "), "rtmp://a.rtmp.youtube.com/live2/abcd-1234")
        for url, key in (("https://youtube.com", "k"), ("rtmp://host/app", ""), ("rtmp://host/app", "a|b"), ("rtmp://host/app", "a b")):
            with self.assertRaises(ValueError):
                S.endpoint(url, key)

    def test_one_encoding_feeds_every_destination(self):
        cmd = S.command({"kind": "file", "path": "v.mp4"}, ["rtmp://a/x/k1", "rtmps://b/y/k2"], "Standard 720p", exe="ffmpeg")
        self.assertEqual(cmd.count("libx264"), 1)
        self.assertIn("[f=flv:onfail=ignore]rtmp://a/x/k1|[f=flv:onfail=ignore]rtmps://b/y/k2", cmd)
        self.assertIn("-stream_loop", cmd)          # the recorded video restarts by itself
        portrait = S.command({"kind": "screen", "audio": None}, ["rtmp://a/x/k"], "Standard 720p", portrait=True, exe="ffmpeg")
        self.assertIn("scale=720:1280", portrait[portrait.index("-filter_complex") + 1])
        self.assertIn("gdigrab", portrait)
        with self.assertRaises(ValueError):
            S.command({"kind": "file", "path": "v.mp4"}, [], "Standard 720p", exe="ffmpeg")

    def test_keys_never_reach_the_log(self):
        self.assertEqual(S.scrub("Failed rtmp://a/x/secret-key", ["secret-key"]), "Failed rtmp://a/x/•••")

    def test_full_frame_is_default_and_whole_image_is_explicit(self):
        for portrait, dimensions in ((False, "1280:720"), (True, "720:1280")):
            for fill in (True, False):
                cmd = S.command({"kind": "file", "path": "v.mp4"}, ["rtmp://a/x/k"], "Standard 720p", portrait, fill=fill)
                graph = cmd[cmd.index("-filter_complex") + 1]
                self.assertIn(("crop=" if fill else "pad=") + dimensions, graph)
                self.assertIn("force_original_aspect_ratio=" + ("increase" if fill else "decrease"), graph)

    def test_windows_device_list(self):
        text = '[dshow @ 1] "HD Webcam" (video)\n[dshow @ 1]   Alternative name "@device_pnp_x"\n[dshow @ 1] "Micro (Realtek)" (audio)\n'
        self.assertEqual(S.parse_devices(text), (["HD Webcam"], ["Micro (Realtek)"]))


@unittest.skipUnless(FF, "requires ffmpeg")
class LocalBroadcastTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.video = os.path.join(self.dir, "clip.mp4")
        subprocess.run([FF, "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=640x360:rate=30", "-t", "1",
                        "-pix_fmt", "yuv420p", self.video], check=True)

    def receiver(self, port, name):
        out = os.path.join(self.dir, name)
        proc = subprocess.Popen([FF, "-v", "error", "-y", "-listen", "1", "-i", f"rtmp://127.0.0.1:{port}/live/key",
                                 "-t", "4", "-c", "copy", out])
        return proc, out

    def duration(self, path):
        r = subprocess.run([shutil.which("ffprobe"), "-v", "error", "-show_entries", "format=duration:stream=codec_name",
                            "-of", "default=nw=1", path], capture_output=True, text=True)
        return r.stdout

    def test_a_one_second_video_is_broadcast_in_a_loop_to_two_destinations(self):
        self.assertFalse(S.has_audio(self.video))
        r1, o1 = self.receiver(19351, "a.flv")
        r2, o2 = self.receiver(19352, "b.flv")
        time.sleep(1)
        targets = [S.endpoint(f"rtmp://127.0.0.1:{p}/live", "key") for p in (19351, 19352)]
        # A third destination that refuses the connection must not stop the other two.
        targets.append(S.endpoint("rtmp://127.0.0.1:19359/live", "dead"))
        stop, frames = threading.Event(), []
        source = {"kind": "file", "path": self.video, "has_audio": False}
        worker = threading.Thread(target=lambda: S.broadcast(lambda: S.command(source, targets, "Standard 720p", exe=FF), stop,
                                                             log=lambda m: None, on_frame=lambda img, fps: frames.append(img.shape), secrets=["key"]))
        worker.start()
        r1.wait(40); r2.wait(40)
        stop.set(); worker.join(15)
        self.assertFalse(worker.is_alive())
        for out in (o1, o2):
            info = self.duration(out)
            self.assertIn("codec_name=h264", info)
            self.assertIn("codec_name=aac", info)      # silent track added: platforms refuse a stream without sound
            seconds = float([l for l in info.splitlines() if l.startswith("duration=")][0].split("=")[1])
            self.assertGreater(seconds, 2.5)           # longer than the 1 s file: it looped
        self.assertTrue(frames)                          # preview images came back for the big screen
        self.assertEqual(frames[0][0], 270)

    def test_a_refused_destination_ends_with_a_clear_message_instead_of_retrying_forever(self):
        stop = threading.Event()
        source = {"kind": "file", "path": self.video, "has_audio": False}
        target = S.endpoint("rtmp://127.0.0.1:19358/live", "topsecret")
        logs = []
        with self.assertRaisesRegex(RuntimeError, "Diffusion interrompue") as caught:
            S.broadcast(lambda: S.command(source, [target], "Standard 720p", exe=FF), stop, log=logs.append,
                        secrets=["topsecret"], retries=1, pause=0.1)
        self.assertNotIn("topsecret", str(caught.exception) + " ".join(logs))

    def test_avatar_pictures_given_by_weechat_reach_the_platform(self):
        import cv2
        import numpy as np
        receiver, output = self.receiver(19354, "avatar.flv")
        time.sleep(1)
        stop = threading.Event()
        frame = np.full((480, 640, 3), (0, 0, 255), dtype=np.uint8)   # rouge, autre taille que le direct
        target = S.endpoint("rtmp://127.0.0.1:19354/live", "key")
        worker = threading.Thread(target=lambda: S.broadcast(
            lambda: S.command({"kind": "frames", "audio": None}, [target], "Standard 720p", exe=FF), stop,
            log=lambda _: None, feed=(lambda: frame, S.frame_size("Standard 720p"))))
        worker.start()
        try:
            receiver.wait(40)
        finally:
            stop.set()
            worker.join(15)
            if receiver.poll() is None:
                receiver.kill(); receiver.wait()
        self.assertFalse(worker.is_alive())
        self.assertIn("codec_name=aac", self.duration(output))
        cap = cv2.VideoCapture(output)
        try:
            ok, picture = cap.read()
        finally:
            cap.release()
        self.assertTrue(ok)
        self.assertEqual(picture.shape, (720, 1280, 3))
        self.assertGreater(int(picture[360, 640, 2]), 200)

    def test_portrait_broadcast_reaches_receiver_without_borders(self):
        import cv2
        source_path = os.path.join(self.dir, "solid.mp4")
        subprocess.run([FF, "-v", "error", "-y", "-f", "lavfi", "-i", "color=red:size=640x360:rate=30", "-t", "1",
                        "-pix_fmt", "yuv420p", source_path], check=True)
        receiver, output = self.receiver(19353, "portrait.flv")
        # This existing local receiver test uses a fixed readiness pause, not a browser wait.
        time.sleep(1)
        stop = threading.Event()
        errors = []
        def send():
            try:
                S.broadcast(lambda: S.command({"kind": "file", "path": source_path, "has_audio": False},
                                               ["rtmp://127.0.0.1:19353/live/key"], "Standard 720p", portrait=True),
                            stop, log=lambda _: None)
            except Exception as exc:
                if not stop.is_set():
                    errors.append(exc)
        worker = threading.Thread(target=send)
        worker.start()
        try:
            receiver.wait(40)
        finally:
            stop.set()
            worker.join(15)
            if receiver.poll() is None:
                receiver.kill()
                receiver.wait()
        self.assertFalse(worker.is_alive())
        self.assertEqual(errors, [])
        cap = cv2.VideoCapture(output)
        try:
            ok, frame = cap.read()
        finally:
            cap.release()
        self.assertTrue(ok)
        self.assertEqual(frame.shape, (1280, 720, 3))
        for y, x in ((0, 0), (0, 719), (1279, 0), (1279, 719)):
            self.assertGreater(int(frame[y, x, 2]), 200)


if __name__ == "__main__":
    unittest.main()
