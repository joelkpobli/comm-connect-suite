"""Local device checks and mode-specific guidance without Tk or a paid call."""
import ast
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_voice as voice


class VoiceSetupTests(unittest.TestCase):
    def test_only_playback_cable_is_detected_including_device_zero(self):
        devices = [
            {'name': 'CABLE Input (VB-Audio Virtual Cable)', 'max_output_channels': 2},
            {'name': 'Speakers', 'max_output_channels': 2},
        ]
        with patch.dict(sys.modules, {'sounddevice': types.SimpleNamespace(query_devices=lambda: devices)}):
            self.assertEqual(voice.cable_output(), 0)
            devices[0]['name'] = 'CABLE Output (VB-Audio Virtual Cable)'
            self.assertIsNone(voice.cable_output())
            devices[0]['name'] = 'CABLE Input'
            devices[0]['max_output_channels'] = 0
            self.assertIsNone(voice.cable_output())

    def test_device_enumeration_failure_is_not_success(self):
        with patch.dict(sys.modules, {'sounddevice': types.SimpleNamespace(query_devices=Mock(side_effect=RuntimeError('no audio')))}):
            self.assertIsNone(voice.cable_output())

    def test_voice_checks_device_and_visual_needs_no_cable(self):
        # Execute the actual UI methods with stand-ins, not a duplicate of their implementation.
        tree = ast.parse((Path(__file__).resolve().parents[1] / 'weechat_app.py').read_text())
        cls = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == 'App')
        methods = [n for n in cls.body if isinstance(n, ast.FunctionDef) and n.name in ('refresh_cable', 'show_voice')]
        ns = {'weechat_voice': voice, 'SUCCESS': 'ok', 'WARN': 'warn'}
        exec(compile(ast.Module(body=methods, type_ignores=[]), '<actual UI methods>', 'exec'), ns)
        app = types.SimpleNamespace(mode=Mock(), cable_status=Mock(), mode_hint=Mock(), voice_box=Mock(), voice_bar=Mock(), conversation=Mock(), live_intro=Mock(), load_voice=Mock())
        app.refresh_cable = lambda: ns['refresh_cable'](app)
        app.mode.get.return_value = 'voice'
        with patch.object(voice, 'cable_output', return_value=0) as check:
            ns['show_voice'](app)
            check.assert_called_once_with()
            self.assertIn('détecté', app.cable_status.config.call_args.kwargs['text'])
            self.assertEqual(app.cable_status.config.call_args.kwargs['fg'], 'ok')
            check.return_value = None
            app.refresh_cable()
            self.assertEqual(app.cable_status.config.call_args.kwargs['fg'], 'warn')
            self.assertIn('non détecté', app.cable_status.config.call_args.kwargs['text'])
            check.reset_mock()
            app.mode.get.return_value = 'visual'
            ns['show_voice'](app)
            check.assert_not_called()
            app.voice_box.pack_forget.assert_called_once_with()
            self.assertIn('micro habituel', app.mode_hint.config.call_args.kwargs['text'])


if __name__ == '__main__':
    unittest.main()
