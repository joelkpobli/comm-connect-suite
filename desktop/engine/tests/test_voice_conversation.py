"""Actual UI callbacks, no provider or microphone. Run under Xvfb."""
import ast
from pathlib import Path
import sys
import threading
import types
import unittest
from unittest.mock import Mock, patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_voice as V

class ConversationTests(unittest.TestCase):
    def setUp(self):
        import tkinter as tk
        self.root = tk.Tk()
        tree = ast.parse((Path(__file__).resolve().parents[1] / 'weechat_app.py').read_text())
        cls = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == 'App')
        methods = [n for n in cls.body if isinstance(n, ast.FunctionDef) and n.name in ('clear_conversation', 'add_dialog')]
        ns = {}
        exec(compile(ast.Module(body=methods, type_ignores=[]), '<actual UI>', 'exec'), ns)
        self.call = threading.Event()
        self.app = types.SimpleNamespace(dialog_text=tk.Text(self.root), dialog_rows={}, dialog_turns=[], dialog_call=self.call,
                                         page='voice', speak=Mock(), hear=Mock())
        self.app.speak.get.return_value='Français'
        self.app.hear.get.return_value='English'
        self.add=lambda who, kind, text, call=None: ns['add_dialog'](self.app, call or self.call, who, kind, text)
        self.clear=lambda: ns['clear_conversation'](self.app)
    def tearDown(self):
        self.root.destroy()
    def test_bidirectional_interleaved_updates_keep_original_and_translation(self):
        self.add('me','said','Bonjour')
        self.add('other','said','Hello')
        self.add('me','heard','Good morning')
        self.add('other','heard','Salut')
        text=self.app.dialog_text.get('1.0','end')
        self.assertIn('Moi · Français\nBonjour\n→ Good morning',text)
        self.assertIn('Interlocuteur · English\nHello\n→ Salut',text)
        self.assertEqual(len(self.app.dialog_turns),2)
    def test_stale_call_and_stopped_call_cannot_write(self):
        self.add('me','said','old',threading.Event())
        self.assertEqual(self.app.dialog_turns,[])
        self.call.set()
        self.add('other','heard','late')
        self.assertEqual(self.app.dialog_turns,[])
    def test_clear_forgets_every_exchange(self):
        self.add('me','said','private')
        self.clear()
        self.assertEqual(self.app.dialog_rows,{})
        self.assertEqual(self.app.dialog_turns,[])
        self.assertNotIn('private',self.app.dialog_text.get('1.0','end'))
    def test_previews_reject_other_destinations_before_network(self):
        with patch('urllib.request.urlopen') as request:
            with self.assertRaises(V.VoiceError):
                V.play_preview('https://evil.example/audio.mp3',threading.Event())
            request.assert_not_called()
    def test_natural_voice_and_imported_voice_used_for_translation(self):
        for voice in ('94d9130d-d4bb-4e35-9baf-fca490506a85','12345678-1234-1234-1234-123456789abc'):
            for lang in ('en','es'):
                task=V.set_task('fr',lang,voice)['data']['pipeline']
                self.assertEqual(task['translations'][0]['speech_generation']['voice_id'],voice)
                self.assertEqual(task['translations'][0]['target_language'],lang)

if __name__=='__main__':
    unittest.main()
