"""Dedicated Windows scenarios exercised on Tk under Xvfb, no accounts or paid calls.
Run: xvfb-run python desktop/engine/tests/test_workspace.py
"""
import os as _os, tempfile as _tempfile
_os.environ["APPDATA"] = _tempfile.mkdtemp()  # imports stay out of the real user folder
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch
from PIL import Image
import numpy as np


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
             patch.object(A.App, 'load_library'), patch.object(A.App, 'load_voice'), patch.object(A.App, 'load_devices'):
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
                    for page in ('visual', 'voice', 'studio', 'transform', 'stream'):
                        app.select_page(page)
                        root.update()
                        self.assertEqual(app.mode.get(), 'voice' if page == 'voice' else 'visual')
                        self.assertEqual(bool(app.voice_box.winfo_viewable()), page == 'voice')
                        # Languages and voice stay in the dedicated left workspace.
                        self.assertEqual(bool(app.voice_bar.winfo_viewable()), page == 'voice')
                        if page == 'voice':
                            for box in (app.speak, app.hear, app.voice, app.dialog_text):
                                self.assertTrue(box.winfo_viewable())
                                self.assertLessEqual(box.winfo_rooty() + box.winfo_height(), root.winfo_rooty() + height)
                            self.assertGreater(app.dialog_text.winfo_height(), 60)
                            app.set_dialog_names('Joel', 'Anna')
                        action = app.btn if page in ('voice', 'visual') else app.studio_btn if page == 'studio' else app.apply_btn if page == 'stream' else app.transform_btn
                        self.assertTrue(action.winfo_viewable())
                        self.assertLessEqual(action.winfo_rooty() + action.winfo_height(), root.winfo_rooty() + height)
                        self.assertGreater(app.view.master.master.winfo_width(), 200)   # room given to the 16:9 screen
                        self.assertGreater(app.view.winfo_width(), 150)
                        # The real webcam has its own frame beside the avatar on live screens only.
                        self.assertEqual(bool(app.cam_box.winfo_viewable()), page in ('visual', 'voice'))
                        if page in ('visual', 'voice'):
                            self.assertGreaterEqual(app.library_column.winfo_rooty(), app.preview_holder.winfo_rooty() + app.preview_holder.winfo_height())
                            self.assertEqual(app.preview_holder.winfo_width(), app.stage.winfo_width() - 24)
                            self.assertLess(abs(app.cam_box.winfo_height() - (app.cam_box.winfo_width() * 9 / 16)), 3)
                            for widget in (app.license_btn, app.wide_btn, app.fullscreen_btn):
                                self.assertTrue(widget.winfo_viewable())
                                self.assertLessEqual(widget.winfo_rootx() + widget.winfo_width(), root.winfo_rootx() + width)
                            self.assertLessEqual(app.license_btn.winfo_rooty() + app.license_btn.winfo_height(), app.wide_btn.winfo_rooty())

                        if page == 'stream':
                            # Weechat Streaming: source choice on the big screen, platforms, go-live and scene always on screen.
                            for widget in (app.chooser, app.platforms_btn, app.stream_btn, app.apply_btn, app.pass_lbl, app.stream_mic, app.stream_format):
                                self.assertTrue(widget.winfo_viewable())
                                self.assertLessEqual(widget.winfo_rooty() + widget.winfo_height(), root.winfo_rooty() + height)
                                self.assertLessEqual(widget.winfo_rootx() + widget.winfo_width(), root.winfo_rootx() + width)
                        for b in app.nav_buttons.values():
                            self.assertLessEqual(b.winfo_rooty() + b.winfo_height(), root.winfo_rooty() + height)
                        if page == 'studio':
                            self.assertTrue(app.studio_balance_lbl.winfo_viewable())
                            self.assertTrue(app.preview_btn.winfo_viewable())
                            self.assertLessEqual(app.preview_btn.winfo_rooty() + app.preview_btn.winfo_height(), root.winfo_rooty() + height)
                            self.assertLessEqual(app.studio_balance_lbl.winfo_rooty() + app.studio_balance_lbl.winfo_height(), root.winfo_rooty() + height)
                app.select_page('voice'); root.update()
                app.set_dialog_names('Joel', 'Anna')
                call = app.stop = A.threading.Event()
                app.dialog_call = call
                app.add_dialog(call, 'me', 'said', 'Bonjour')
                app.add_dialog(call, 'other', 'said', 'Hello')
                app.add_dialog(call, 'me', 'heard', 'Good morning')
                app.add_dialog(call, 'other', 'heard', 'Salut')
                app.voice_tools_btn.invoke(); root.update()
                self.assertTrue(app.import_btn.winfo_viewable())
                app.voice_tools_btn.invoke(); root.update()
                self.assertFalse(app.import_btn.winfo_viewable())
                app.worker = types.SimpleNamespace(is_alive=lambda: True)
                app.toggle()
                self.assertTrue(call.is_set())
                self.assertEqual(app.btn.cget('text'), 'Démarrer avec la voix')
                app.worker = None
                app.stop = A.threading.Event()  # subsequent independent fullscreen tests start idle
                app.select_page('visual'); root.update()
                self.assertEqual(app.dialog_names, {'me': 'Moi', 'other': 'Interlocuteur'})
                self.assertEqual(app.dialog_turns, [])
                app.reset_start_button()
                self.assertEqual(app.btn.cget('text'), 'Démarrer le Swap Live')
                # Rarely changed picture settings are folded; avatar scroll arrows are always there.
                self.assertFalse(app.advanced.winfo_manager())
                app.advanced_btn.invoke(); root.update()
                self.assertTrue(app.advanced.winfo_manager())
                app.advanced_btn.invoke(); root.update()
                app.kind_buttons["avatars"].invoke(); root.update()
                self.assertTrue(app.gallery_up.winfo_viewable())
                self.assertTrue(app.gallery_down.winfo_viewable())
                app.kind_buttons["avatars"].invoke(); root.update()
                self.assertEqual(A.TRANSFORM_POINTS_PER_SECOND, 3)
                app.select_page('visual')
                app.mirror = A.weechat_cloud.read_image(path)
                app.refresh(); root.update()
                self.assertIsNotNone(app.cam_view.image)      # webcam shown in its own frame
                # The webcam fills its whole frame, even from an upright picture: no black bars beside it.
                self.assertEqual((app.cam_view.image.width(), app.cam_view.image.height()), (app.cam_box.winfo_width(), app.cam_box.winfo_height()))
                self.assertGreater(app.cam_box.winfo_width(), 1.6 * app.cam_box.winfo_height())
                self.assertFalse(app.cam_btn.winfo_manager())
                self.assertTrue(app.ready.winfo_manager())    # big screen: avatar ready, not the webcam
                # Swap Live fills the camera frame by default and the screen keeps the camera's 16:9 shape: no side bars.
                self.assertTrue(app.live_fill)
                # Prepared avatar: changing the background updates the BIG preview immediately,
                # never the call reference, camera sender or points meter. Imports reset the mask.
                original = app.avatar.copy()
                mask = np.zeros(original.shape[:2], np.uint8)
                mask[:, original.shape[1] // 3:2 * original.shape[1] // 3] = 255
                with patch.object(A.weechat_account, 'cloud_session') as provider, patch.object(app, 'start_meter') as meter:
                    app.set_avatar(path, original, mask)
                    app.set_background(np.full((360, 640, 3), (10, 180, 30), np.uint8), 'Bureau')
                    root.update()
                    first = app.still.copy()
                    self.assertIsNotNone(app.view.image)
                    self.assertIn('Aperçu fixe gratuit', app.scene_preview.cget('text'))
                    app.set_background(np.full((360, 640, 3), (180, 10, 30), np.uint8), 'Salon')
                    root.update()
                    self.assertFalse(np.array_equal(first, app.still))
                    np.testing.assert_array_equal(app.avatar, original)
                    self.assertEqual(app.face, path)
                    app.scene.set('room'); app.show_scene(); root.update()
                    np.testing.assert_array_equal(app.still, A.weechat_cloud.present(
                        A.weechat_decor.compose(original, mask, app.mirror), A.weechat_cloud.CAMERA_SIZE,
                        app.live_orientation, app.live_fill, None))
                    app.clear_background(); root.update()
                    np.testing.assert_array_equal(app.still, A.weechat_cloud.present(
                        original, A.weechat_cloud.CAMERA_SIZE, app.live_orientation, app.live_fill, None))
                    app.set_avatar(path, original)
                    self.assertIsNone(app.avatar_mask)
                    provider.assert_not_called(); meter.assert_not_called()
                # Décor: one button on the preview, the avatar's own setting by default; its choice is what the call request carries.
                self.assertEqual(app.scene.get(), 'avatar')
                self.assertIn("Décor de l'avatar", app.scene_btn.cget('text'))
                self.assertIs(app.scene_btn.master, app.preview_controls)
                self.assertEqual(app.scene_btn.winfo_manager(), 'pack')
                # Portrait changes the actual preview shape before any provider call.
                with patch.object(A.weechat_account, 'cloud_session') as provider:
                    app.live_format.current(1)
                    app.live_format.event_generate('<<ComboboxSelected>>')
                    root.update()
                    self.assertEqual(app.live_orientation, 'portrait')
                    self.assertIn('Weechat Camera Portrait', app.camera_hint.cget('text'))
                    self.assertGreater(app.preview_screen.winfo_height(), app.preview_screen.winfo_width())
                    # Controls must never hide any part of the portrait or landscape image.
                    for width, height in ((1473, 768), (1280, 820), (920, 620)):
                        root.geometry(f'{width}x{height}')
                        app.refresh(); root.update()
                        image_bottom = app.preview_screen.winfo_rooty() + app.preview_screen.winfo_height()
                        for widget in (app.ready, app.scene_btn):
                            self.assertTrue(widget.winfo_viewable())
                            self.assertGreaterEqual(widget.winfo_rooty(), image_bottom)
                            self.assertLessEqual(widget.winfo_rootx() + widget.winfo_width(),
                                                 root.winfo_rootx() + root.winfo_width())
                        self.assertEqual(app.preview_screen.winfo_children(), [app.view])
                    if os.environ.get('WEECHAT_SCREENSHOT'):
                        from PIL import ImageGrab
                        root.geometry('1473x768'); app.refresh(); root.update()
                        ImageGrab.grab().save(os.environ['WEECHAT_SCREENSHOT'])
                    app.scene_btn.invoke()
                    app.refresh(); root.update()
                    self.assertTrue(app.scene_preview.winfo_manager())
                    self.assertIsNotNone(app.scene_preview.image)
                    self.assertIn('aperçu privé', app.scene_preview.cget('text'))
                    chosen = np.full((360, 640, 3), (0, 200, 0), np.uint8)
                    app.set_background(chosen, 'Jardin')
                    root.update()
                    self.assertIn('référence', app.scene_preview.cget('text'))
                    self.assertIn('Résultat avatar après Démarrer', app.scene_preview.cget('text'))
                    app.clear_background(); root.update()
                    self.assertFalse(app.scene_preview.winfo_manager())
                    provider.assert_not_called()
                    app.live_format.current(0)
                    app.change_live_format()
                    self.assertNotIn('Camera Portrait', app.camera_hint.cget('text'))
                    for kind in ('live', 'video'):
                        control = getattr(app, kind + '_use')
                        control.current(1)
                        app.apply_use(kind)
                        self.assertEqual(getattr(app, kind + '_format').current(), 1)
                        self.assertEqual(getattr(app, kind + '_fit').current(), 1)
                        control.current(0)
                        app.apply_use(kind)
                        self.assertEqual(getattr(app, kind + '_format').current(), 0)
                with patch.object(app, 'busy', return_value=True):
                    app.live_format.current(1)
                    app.change_live_format()
                    self.assertEqual(app.live_format.current(), 0)
                    self.assertEqual(app.live_orientation, 'landscape')
                sent = []
                with patch.object(A.weechat_account, 'cloud_session', side_effect=lambda *a, **k: sent.append(k) or {'status': 'refused'}), \
                     patch.object(A.App, 'live', return_value={}):
                    app.open_live('sid', 'img', 'visual', app.scene.get())
                    app.scene_btn.invoke()
                    self.assertIn("Mon décor réel", app.scene_btn.cget('text'))
                    self.assertIn("Mon décor réel", app.scene_lbl.cget('text'))
                    app.open_live('sid', 'img', 'visual', app.scene.get())
                    # A running call keeps its décor and its outfit: neither control changes anything.
                    with patch.object(app, 'busy', return_value=True), patch.object(A.messagebox, 'showinfo'), \
                         patch.object(A.filedialog, 'askopenfilename', return_value=path) as ask:
                        app.scene_btn.invoke(); app.outfit_btn.invoke()
                        self.assertEqual(app.scene.get(), 'room')
                        ask.assert_not_called()
                    # Outfit: none by default; an imported picture travels with the call, and removing it restores the avatar's clothes.
                    self.assertIsNone(sent[-1]['outfit'])
                    with patch.object(A.filedialog, 'askopenfilename', return_value=path):
                        app.outfit_btn.invoke()
                    self.assertEqual(open(app.outfit, 'rb').read(), open(path, 'rb').read())  # kept in the person's clothes list
                    self.assertIn(app.outfit, [e['path'] for e in A.weechat_library.imports('outfits')])
                    app.open_live('sid', 'img', 'visual', app.scene.get(), 'TENUE')
                    app.outfit_drop.invoke()
                    self.assertIsNone(app.outfit)
                self.assertEqual(sent[2]['outfit'], 'TENUE')
                # The gallery now configures the actual backdrop, never silently discarding an outfit.
                before = app.background
                with patch.object(A.messagebox, 'showinfo'):
                    app.outfit = path
                    app.set_background(np.full((180, 320, 3), 100, np.uint8), 'Office')
                    self.assertIs(app.background, before)
                    app.outfit = None
                    app.set_background(np.full((180, 320, 3), 100, np.uint8), 'Office')
                    self.assertEqual(app.scene.get(), 'library')
                    self.assertIsNotNone(app.decor_thumb.image)
                    with patch.object(A.filedialog, 'askopenfilename') as ask:
                        app.pick_outfit()
                        ask.assert_not_called()
                    app.clear_background()
                    self.assertIsNone(app.background)
                    self.assertEqual(app.scene.get(), 'avatar')
                    app.quality.current(1); app.change_quality()
                    self.assertEqual(app.live_resolution, '1080p')
                    with patch.object(app, 'busy', return_value=True):
                        app.quality.current(0); app.change_quality()
                        self.assertEqual(app.live_resolution, '1080p')
                        self.assertEqual(app.quality.current(), 1)
                        app.clear_background()
                    w = app.view.winfo_width()
                    app.toggle_wide(); root.update()
                    self.assertGreater(app.view.winfo_width(), w)
                    self.assertTrue(app.cam_box.winfo_viewable())
                    app.toggle_wide(); root.update()
                sent = sent[:2]
                self.assertEqual([k['scene'] for k in sent], ['avatar', 'room'])
                self.assertEqual(app.live_fit.current(), 1)
                screen = app.view.master
                self.assertLess(abs(screen.winfo_width() * 9 - screen.winfo_height() * 16), 32)
                self.assertGreaterEqual(app.view.image.width(), screen.winfo_width() - 2)
                self.assertGreaterEqual(app.view.image.height(), screen.winfo_height() - 2)
                self.assertEqual(A.screen_size(1000, 400), (711, 400))
                self.assertEqual(A.screen_size(640, 900), (640, 360))
                # Fullscreen shares the latest avatar frames; no provider call or debit is started.
                with patch.object(app, 'start_meter') as meter, patch.object(app, 'toggle') as start:
                    app.fullscreen_btn.invoke(); root.update()
                    win = app.fullscreen_window
                    self.assertIsNotNone(win)
                    self.assertTrue(win.attributes('-fullscreen'))
                    app.refresh(); root.update()
                    self.assertIsNotNone(app.fullscreen_view.image)
                    self.assertEqual((app.fullscreen_view.image.width(), app.fullscreen_view.image.height()),
                                     (app.fullscreen_view.winfo_width(), app.fullscreen_view.winfo_height()))
                    app.open_fullscreen()
                    self.assertIs(app.fullscreen_window, win)  # no duplicate window
                    # A running session keeps updating the enlarged avatar, not a frozen snapshot.
                    app.worker = types.SimpleNamespace(is_alive=lambda: True)
                    app.on_frame(np.full((540, 960, 3), (0, 0, 255), dtype='uint8'), 25)
                    app.refresh(); root.update()
                    photo = app.fullscreen_view.image
                    self.assertEqual(root.tk.call(str(photo), 'get', 20, 20), (255, 0, 0))
                    app.on_frame(np.full((540, 960, 3), (255, 0, 0), dtype='uint8'), 25)
                    app.refresh(); root.update()
                    self.assertEqual(root.tk.call(str(app.fullscreen_view.image), 'get', 20, 20), (0, 0, 255))
                    win.event_generate('<Escape>'); root.update()
                    self.assertIsNone(app.fullscreen_window)
                    self.assertTrue(app.worker.is_alive())
                    self.assertFalse(app.stop.is_set())
                    app.refresh(); root.update()
                    self.assertEqual(root.tk.call(str(app.view.image), 'get', 20, 20), (0, 0, 255))
                    app.open_fullscreen(); root.update()
                    app.fullscreen_view.event_generate('<Button-1>'); root.update()
                    self.assertIsNone(app.fullscreen_window)
                    meter.assert_not_called(); start.assert_not_called()
                    app.worker = None
                app.open_fullscreen(); root.update()
                app.select_page('studio'); root.update()
                self.assertIsNone(app.fullscreen_window)
                self.assertFalse(app.fullscreen_btn.winfo_manager())
                app.select_page('visual'); root.update()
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
                # Weechat Streaming: Effets is announced, never clickable; Tenues offers the catalogue by category and imports.
                app.select_page('stream'); root.update()
                def texts(widget):
                    found = []
                    for child in widget.winfo_children():
                        if child.winfo_class() in ('Button', 'Label'):
                            found.append((child.cget('text'), str(child.cget('state'))))
                        found += texts(child)
                    return found
                app.show_tab('effects'); root.update()
                self.assertIn(('Glace\nBientôt', 'disabled'), texts(app.grid_area))
                app.show_tab('outfits'); root.update()
                self.assertIn(('Importer une tenue…', 'normal'), texts(app.grid_area))
                self.assertIn(('Maillots', 'normal'), texts(app.grid_area))
                self.assertEqual({e['cat'] for e in app.outfit_entries('all') if not e.get('mine')}, {'pulls', 'maillots', 'africains', 'vestes', 'chic'})
                app.filter_outfits('vestes'); root.update()
                self.assertEqual({e['cat'] for e in app.outfit_entries('vestes')}, {'vestes'})
                app.show_tab('mine'); root.update()
                app.show_tab('avatars'); root.update()
                # Every platform has its own steps; saving one keeps the key on this PC and hidden on screen.
                self.assertGreaterEqual(len(A.weechat_stream.GUIDES), 17)
                app.open_platforms(); root.update()
                app.open_platforms('TikTok'); root.update()
                self.assertEqual(app.dest_url.get(), '')
                app.open_platforms('YouTube'); root.update()
                self.assertEqual(app.dest_url.get(), 'rtmp://a.rtmp.youtube.com/live2')
                app.dest_key.insert(0, 'abcd-1234')
                stored = []
                app.destinations = []
                with patch.object(A.weechat_stream, '_DIR', tempfile.mkdtemp()) as folder, \
                     patch.object(A.weechat_stream, '_FILE', os.path.join(tempfile.mkdtemp(), 'd.json')):
                    app.add_destination('YouTube'); root.update()
                    for widget in app.dest_list.winfo_children():
                        for child in widget.winfo_children():
                            stored.append(str(child.cget('text')))
                    app.dest_list.winfo_children()[0].winfo_children()[0].invoke()   # untick: must still save
                    self.assertEqual(A.weechat_stream.load()[0]['on'], False)
                    app.dest_list.winfo_children()[0].winfo_children()[0].invoke()
                self.assertNotIn('abcd-1234', ' '.join(stored))
                app.platform_window.destroy(); root.update()
                # Live: refused without a source, a destination, the licence or once the period is over.
                app.destinations, saved_destinations = [], app.destinations
                app.source = None
                with patch.object(A.messagebox, 'showwarning') as warned, patch.object(A.weechat_stream, 'broadcast') as sent:
                    app.toggle_stream()
                warned.assert_called_once(); sent.assert_not_called()
                app.destinations = saved_destinations
                app.stream_video, app.source = path, 'video'
                over = {'replay': False, 'live': True, 'replay_until': None, 'live_until': '2027-02-12T00:00:00+00:00'}
                with patch.object(app, 'allowed', return_value=True), patch.object(A.weechat_account, 'fresh', side_effect=lambda s: s), \
                     patch.object(A.weechat_account, 'stream_pass', return_value=over), \
                     patch.object(A.messagebox, 'askyesno', return_value=False), patch.object(A.weechat_stream, 'broadcast') as sent:
                    app.toggle_stream()
                    sent.assert_not_called()
                    self.assertIn('terminée', app.pass_lbl.cget('text'))
                    app.source = 'screen'; app.render_pass(); root.update()
                    self.assertIn('12/02/2027', app.pass_lbl.cget('text'))
                    app.source = 'video'
                with patch.object(app, 'allowed', return_value=False), patch.object(A.weechat_account, 'stream_pass') as asked, \
                     patch.object(A.weechat_stream, 'broadcast') as sent:
                    app.toggle_stream()
                    asked.assert_not_called(); sent.assert_not_called()
                active = dict(over, replay=True, replay_until='2027-02-12T00:00:00+00:00')
                sent_to = {}
                def finish():
                    def done():
                        if app.streaming:
                            root.after(10, done)
                        else:
                            root.quit()
                    root.after(0, done)
                    root.after(5000, root.quit)
                    root.mainloop()
                with patch.object(app, 'allowed', return_value=True), patch.object(A.weechat_account, 'fresh', side_effect=lambda s: s), \
                     patch.object(A.weechat_account, 'stream_pass', return_value=active), \
                     patch.object(A.weechat_stream, 'has_audio', return_value=True), patch.object(A.weechat_stream, 'ffmpeg', return_value='ffmpeg'), \
                     patch.object(A.weechat_stream, 'broadcast', side_effect=lambda make, stop, **k: sent_to.update(cmd=make(), **k)), \
                     patch.object(app, 'start_meter') as meter:
                    app.toggle_stream()
                    finish()
                    meter.assert_not_called()                       # no points, no Studio hours
                    self.assertIn('rtmp://a.rtmp.youtube.com/live2/abcd-1234', sent_to['cmd'][sent_to['cmd'].index('tee') + 1])
                    self.assertEqual(sent_to['secrets'], ['abcd-1234'])
                    self.assertIsNone(sent_to['feed'])
                    # Avatar live: the running avatar is relayed; stopping the live keeps the call, stopping the call ends the live.
                    call = app.stop = A.threading.Event()
                    app.worker = types.SimpleNamespace(is_alive=lambda: True)
                    app.source = 'avatar'
                    app.on_frame(np.full((720, 1280, 3), 90, np.uint8), 25)
                    relayed = {}
                    def relay(make, stop, **k):
                        relayed.update(cmd=make(), picture=k['feed'][0](), size=k['feed'][1])
                        stop.wait(10)
                    with patch.object(A.weechat_stream, 'broadcast', side_effect=relay):
                        for stopper in (app.toggle_stream, call.set):
                            app.toggle_stream(); root.update()
                            self.assertEqual(app.stream_btn.cget('text'), 'Arrêter le live')
                            stopper()
                            finish()
                            app.live_thread.join(5)
                            self.assertFalse(app.relaying())
                            if stopper == app.toggle_stream:
                                self.assertFalse(call.is_set())
                    self.assertIn('rawvideo', relayed['cmd'])
                    self.assertEqual(relayed['size'], (1280, 720))
                    self.assertEqual(relayed['picture'].shape, (720, 1280, 3))
                    meter.assert_not_called()                       # the avatar's own meter is the only debit
                app.worker, app.source, app.frame = None, None, None
                root.update()
                app.session = None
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
                # The person in the photo brings their own scenery unless the user picks the video's.
                self.assertEqual(A.SCENERY[app.transform_scenery.get()], 'photo')
                self.assertEqual(app.face, path)
                self.assertIsNone(app.video)
                self.assertFalse(failures)
            finally:
                app.stop.set()
                app.mirror_stop.set()
                root.destroy()


if __name__ == '__main__':
    unittest.main()
