"""Son de la diffusion en boucle : la sortie de l'appel et celle du PC jouent ensemble."""
from pathlib import Path
import sys
import threading
import types
import unittest
from unittest.mock import patch

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_audio
with patch.dict(sys.modules, {"weechat_swap": types.ModuleType("weechat_swap")}):
    import weechat_studio

CABLE = "CABLE Input (VB-Audio Virtual Cable)"


class AudioTests(unittest.TestCase):
    def test_call_output_is_also_heard_on_the_pc(self):
        with patch.object(weechat_audio, "default_name", return_value="Casque"):
            self.assertEqual(weechat_audio.targets(CABLE), [CABLE, weechat_audio.DEFAULT])
            self.assertEqual(weechat_audio.targets(CABLE, listen=False), [CABLE])
            # Already the PC output: never played twice.
            self.assertEqual(weechat_audio.targets(weechat_audio.DEFAULT), [weechat_audio.DEFAULT])
            self.assertEqual(weechat_audio.targets("Casque"), ["Casque"])

    def test_preview_refuses_a_virtual_cable_as_default_output(self):
        with patch.object(weechat_audio, "default_name", return_value=CABLE):
            with self.assertRaisesRegex(RuntimeError, "sans le diffuser"):
                weechat_audio.targets(None)

    def test_missing_named_output_is_never_sent_to_default_speakers(self):
        sd = types.SimpleNamespace(query_devices=lambda: [], OutputStream=lambda **k: self.fail("Unexpected audio output"))
        with patch.dict(sys.modules, {"sounddevice": sd}):
            with self.assertRaisesRegex(RuntimeError, "introuvable"):
                weechat_audio.Player(np.zeros((4800, 2), np.int16), CABLE)

    def test_loop_plays_on_every_output_and_survives_a_missing_one(self):
        opened, closed, stop = [], [], threading.Event()

        class Player:
            def __init__(self, pcm, name, log):
                if name == "absente":
                    raise RuntimeError("périphérique introuvable")
                opened.append(name)
            def restart(self):
                pass
            def close(self):
                closed.append(1)

        class Cap:
            def isOpened(self): return True
            def get(self, _): return 30.0
            def read(self):
                stop.set()
                return True, np.zeros((72, 128, 3), np.uint8)
            def release(self): pass

        with patch.object(weechat_studio.cv2, "VideoCapture", return_value=Cap()), \
             patch.object(weechat_audio, "decode", return_value=np.zeros((4800, 2), np.int16)), \
             patch.object(weechat_audio, "Player", Player):
            weechat_studio.play("v.mp4", stop, log=lambda m: None, vcam_on=False,
                                audio_out=[CABLE, "absente", weechat_audio.DEFAULT])
        self.assertEqual(opened, [CABLE, weechat_audio.DEFAULT])
        self.assertEqual(len(closed), 2)


if __name__ == "__main__":
    unittest.main()
