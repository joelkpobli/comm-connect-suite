"""Décor du Swap Live : la demande d'appel porte le choix fait avant de démarrer. Aucun réseau.
Run: python desktop/engine/tests/test_scene.py
"""
import io, json, sys, unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_account


class SceneTests(unittest.TestCase):
    def sent(self, **kw):
        seen = []

        def fake(req, timeout=0):
            seen.append(json.loads(req.data))
            return io.BytesIO(b'{"status": "ready"}')
        with patch.object(weechat_account.urllib.request, 'urlopen', side_effect=fake):
            weechat_account.cloud_session({'access_token': 't'}, 'sid', avatar='A', **kw)
        return seen[0]

    def test_call_request_carries_the_chosen_scene(self):
        self.assertEqual(self.sent()['scene'], 'avatar')              # default: the avatar's own setting
        self.assertEqual(self.sent(scene='avatar')['scene'], 'avatar')
        self.assertEqual(self.sent(scene='room')['scene'], 'room')    # the caller's real room
        self.assertEqual(self.sent(scene='other')['scene'], 'avatar')  # anything else falls back to the default

    def test_call_request_carries_the_outfit_only_when_one_is_chosen(self):
        self.assertNotIn('outfit', self.sent())
        self.assertEqual(self.sent(outfit='TENUE')['outfit'], 'TENUE')

    def test_hd_and_library_choices_are_passed_unchanged(self):
        for resolution in ('720p', '1080p'):
            body = self.sent(scene='library', background='DECOR', resolution=resolution)
            self.assertEqual(body['resolution'], resolution)
            self.assertEqual(body['scene'], 'library')
            self.assertEqual(body['background'], 'DECOR')
        self.assertNotIn('resolution', self.sent())  # older call contract stays compatible

    def test_extra_reference_and_invalid_resolution_are_refused_locally(self):
        for kw in ({'outfit': 'TENUE', 'background': 'DECOR'}, {'resolution': '4k'}):
            with patch.object(weechat_account.urllib.request, 'urlopen') as send:
                with self.assertRaises(weechat_account.ChargeError):
                    weechat_account.cloud_session({'access_token': 't'}, 'sid', avatar='A', **kw)
                send.assert_not_called()

    def test_release_sends_no_scene(self):
        seen = []
        with patch.object(weechat_account.urllib.request, 'urlopen', side_effect=lambda req, timeout=0: seen.append(json.loads(req.data)) or io.BytesIO(b'{}')):
            weechat_account.cloud_session({'access_token': 't'}, 'sid', action='release')
        self.assertNotIn('scene', seen[0])


if __name__ == '__main__':
    unittest.main()
