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
        # Keep imported modules registered: playback dynamically imports the same audio module.
        sys.modules.setdefault('weechat_swap', types.ModuleType('weechat_swap'))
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
                            self.assertTrue(app.preview_btn.winfo_viewable())
                            self.assertLessEqual(app.preview_btn.winfo_rooty() + app.preview_btn.winfo_height(), root.winfo_rooty() + height)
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
                # Without the licence the camera button leads to its purchase page; with it, nothing is sold again.
                app.select_page('studio')
                app.session, app.license = {'user': {'id': 'u'}}, False
                app.update_license(); root.update()
                self.assertTrue(app.license_btn.winfo_viewable())
                self.assertIn('10 000 FCFA', app.license_btn.cget('text'))
                self.assertEqual(app.studio_btn.cget('state'), 'disabled')
                self.assertEqual(app.btn.cget('state'), 'disabled')
                with patch.object(A.webbrowser, 'open') as opened:
                    app.license_btn.invoke()
                opened.assert_called_once_with(A.weechat_account.SITE + '/credits#camera')
                app.license = True
                app.update_license()
                self.assertIn('activée', app.license_btn.cget('text'))
                self.assertEqual(app.studio_btn.cget('state'), 'normal')
                self.assertEqual(app.btn.cget('state'), 'normal')
                with patch.object(A.webbrowser, 'open') as opened, patch.object(A.messagebox, 'showinfo'):
                    app.license_btn.invoke()
                opened.assert_not_called()
                # The sound preview plays on this PC only: no virtual camera, no licence check, no debit.
                app.session, app.license, app.video = None, False, path
                played = {}
                with patch.object(A.weechat_studio, 'play', side_effect=lambda *a, **k: played.update(k)), \
                     patch.object(app, 'start_meter') as meter, patch.object(app, 'allowed') as allowed:
                    app.toggle_preview()
                    # Process Tk callbacks from the worker, just like the installed app does.
                    def finished():
                        if app.worker.is_alive():
                            root.after(10, finished)
                        else:
                            root.quit()
                    root.after(0, finished)
                    root.after(5000, root.quit)
                    root.mainloop()
                    self.assertFalse(app.worker.is_alive())
                meter.assert_not_called()
                allowed.assert_not_called()
                self.assertIs(played['vcam_on'], False)
                self.assertEqual(played['audio_out'], [A.weechat_audio.DEFAULT])
                app.video = None
                root.update()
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
