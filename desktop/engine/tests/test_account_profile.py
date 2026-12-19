"""Account identity uses the owner-scoped profile, never the call media."""
import sys
from pathlib import Path
import unittest
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import weechat_account as account

class ProfileTests(unittest.TestCase):
    def test_owner_profile_and_symbol(self):
        session = {"access_token": "test-token", "user": {"id": "owner", "email": "test@example.com"}}
        with patch.object(account, '_req', return_value=[{"display_name": "Marc Dupont", "avatar_choice": "spark", "avatar_path": None}]) as request:
            result = account.profile(session)
            self.assertEqual(result['name'], 'Marc Dupont')
            self.assertEqual(account.profile_symbol(result['name'], result['choice']), '✦')
            self.assertIn('id=eq.owner', request.call_args.args[0])
            self.assertEqual(request.call_args.kwargs['token'], 'test-token')
            self.assertIsNone(result['photo'])

    def test_rejects_another_owners_photo_and_external_signed_url(self):
        session = {"access_token": "test-token", "user": {"id": "owner"}}
        with patch.object(account, '_req', return_value=[{"avatar_choice": "photo", "avatar_path": "other/photo.webp"}]) as request, patch.object(account.urllib.request, 'urlopen') as download:
            self.assertIsNone(account.profile(session)['photo'])
            self.assertEqual(request.call_count, 1)
            download.assert_not_called()
        with patch.object(account, '_req', side_effect=[[{"avatar_choice": "photo", "avatar_path": "owner/photo.webp"}], {"signedURL": "https://example.org/photo"}]), patch.object(account.urllib.request, 'urlopen') as download:
            self.assertIsNone(account.profile(session)['photo'])
            download.assert_not_called()

    def test_downloads_private_photo_only_and_keeps_initials_on_failure(self):
        session = {"access_token": "test-token", "user": {"id": "owner"}}
        with patch.object(account, '_req', side_effect=[[{"display_name": "Marc", "avatar_choice": "photo", "avatar_path": "owner/photo.webp"}], {"signedURL": "/object/sign/profile-photos/owner/photo.webp?token=test"}]), patch.object(account.urllib.request, 'urlopen') as download:
            download.return_value.__enter__.return_value.read.return_value = b'photo'
            result = account.profile(session)
            self.assertEqual(result['photo'], b'photo')
            self.assertEqual(download.call_args.args[0], account.URL + '/storage/v1/object/sign/profile-photos/owner/photo.webp?token=test')
        self.assertEqual(account.profile_symbol('Marc Dupont', 'photo'), 'MD')

if __name__ == '__main__':
    unittest.main()