"""Dedicated Windows scenarios exercised on Tk under Xvfb, no accounts or paid calls.
Run: xvfb-run python desktop/engine/tests/test_workspace.py
"""
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch
from PIL import Image


@unittest.skipUnless(os.environ.get('DISPLAY') or sys.platform == 'win32', 'requires a Tk display')
class WorkspaceTests(unittest.TestCase):
    def test_pages_keep_settings_independent_and_stop_mode_changes_during_call(self):
        import tkinter as tk
        sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
        # Use the real catalogue with a local stand-in portrait: never fetch remote images in this offline test.
        with patch.dict(sys.modules, {'weechat_swap': types.ModuleType('weechat_swap')}):
            import weechat_app as A
        with patch.object(A.weechat_account, 'restore', return_value=None), \
             patch.object(A.weechat_audio, 'outputs', return_value=[]), \
             patch.object(A.App, 'load_library'), patch.object(A.App, 'load_voice'):
            root = tk.Tk()
            failures = []
            root.report_callback_exception = lambda kind, exc, tb: failures.append(exc)
            app = A.App(root)
            try:
                self.assertGreaterEqual(len(A.weechat_library.catalogue()['avatars']), 20)
                path = os.path.join(tempfile.mkdtemp(), 'portrait.jpg')
                Image.new('RGB', (900, 1200), (90, 120, 150)).save(path)
                app.set_avatar(path, A.weechat_cloud.read_image(path))
                for width, height in ((1280, 820), (920, 620)):
                    root.geometry(f'{width}x{height}')
                    for page in ('visual', 'voice', 'studio', 'transform'):
                        app.select_page(page)
                        root.update()
                        self.assertEqual(app.mode.get(), 'voice' if page == 'voice' else 'visual')
                        self.assertEqual(bool(app.voice_box.winfo_viewable()), page == 'voice')
                        action = app.btn if page in ('voice', 'visual') else app.studio_btn if page == 'studio' else app.transform_btn
                        self.assertTrue(action.winfo_viewable())
                        self.assertLessEqual(action.winfo_rooty() + action.winfo_height(), root.winfo_rooty() + height)
                        self.assertGreater(app.view.winfo_width(), 200)
                        # The real webcam has its own frame beside the avatar on live screens only.
                        self.assertEqual(bool(app.cam_box.winfo_viewable()), page in ('visual', 'voice'))
                        if page == 'studio':
                            self.assertTrue(app.studio_balance_lbl.winfo_viewable())
                            self.assertLessEqual(app.studio_balance_lbl.winfo_rooty() + app.studio_balance_lbl.winfo_height(), root.winfo_rooty() + height)
                app.select_page('visual')
                app.mirror = A.weechat_cloud.read_image(path)
                app.refresh(); root.update()
                self.assertIsNotNone(app.cam_view.image)      # webcam shown in its own frame
                self.assertFalse(app.cam_btn.winfo_manager())
                self.assertTrue(app.ready.winfo_manager())    # big screen: avatar ready, not the webcam
                app.mirror = None
                app.refresh(); root.update()
                self.assertIsNone(app.cam_view.image)
                self.assertTrue(app.cam_btn.winfo_manager())
                tile = A.weechat_library.tile(Image.new('RGB', (900, 1200), (200, 10, 10)))
                self.assertEqual(tile.size, (84, 84))
                self.assertNotEqual(tile.getpixel((0, 0)), tile.getpixel((42, 42)))   # rounded corner
                app.select_page('voice')
                app.worker = types.SimpleNamespace(is_alive=lambda: True)
                with patch.object(A.messagebox, 'showinfo'):
                    app.select_page('visual')
                self.assertEqual(app.page, 'voice')
                self.assertEqual(app.mode.get(), 'voice')
                app.worker = None
                # A file selected for transformation must not silently replace the live avatar or loop video.
                with patch.object(A.filedialog, 'askopenfilename', return_value=path):
                    app.pick_transform_photo()
                self.assertEqual(app.transform_face, path)
                self.assertEqual(app.face, path)
                self.assertIsNone(app.video)
                self.assertFalse(failures)
            finally:
                app.stop.set()
                app.mirror_stop.set()
                root.destroy()


if __name__ == '__main__':
    unittest.main()
