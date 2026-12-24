"""Device routing, no hardware or paid session. Run directly before packaging."""
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import patch

ENGINE = Path(__file__).resolve().parents[1]


def load_swap():
    # Isolate optional inference dependencies without mutating other tests' modules.
    spec = importlib.util.spec_from_file_location('camera_output_swap', ENGINE / 'weechat_swap.py')
    module = importlib.util.module_from_spec(spec)
    with patch.dict(sys.modules, {name: types.ModuleType(name) for name in ('cv2', 'onnxruntime', 'weechat_models')}):
        spec.loader.exec_module(module)
    return module


class CameraOutputTests(unittest.TestCase):
    def setUp(self):
        self.swap = load_swap()

    def test_portrait_opens_only_the_named_device_at_both_resolutions(self):
        for width, height in ((720, 1280), (1080, 1920)):
            with self.subTest(size=(width, height)):
                camera = types.SimpleNamespace(device='Weechat Camera Portrait')
                virtual = types.SimpleNamespace(Camera=unittest.mock.Mock(return_value=camera))
                messages = []
                with patch.dict(sys.modules, {'pyvirtualcam': virtual}):
                    self.assertIs(self.swap.open_vcam(width, height, messages.append), camera)
                virtual.Camera.assert_called_once_with(width=width, height=height, fps=20,
                                                       backend='unitycapture', device='Weechat Camera Portrait')
                self.assertIn('Weechat Camera Portrait', messages[0])

    def test_missing_portrait_never_falls_back_to_landscape_obs_or_another_device(self):
        virtual = types.SimpleNamespace(Camera=unittest.mock.Mock(side_effect=RuntimeError('not installed')))
        messages = []
        with patch.dict(sys.modules, {'pyvirtualcam': virtual}):
            self.assertIsNone(self.swap.open_vcam(720, 1280, messages.append))
        self.assertEqual(virtual.Camera.call_count, 1)
        self.assertIn('RuntimeError: not installed', messages[0])
        self.assertIn('720×1280', messages[0])
        self.assertIn('mettez Weechat à jour', messages[1])

    def test_landscape_keeps_the_existing_camera(self):
        camera = types.SimpleNamespace(device='Weechat Camera')
        virtual = types.SimpleNamespace(Camera=unittest.mock.Mock(return_value=camera))
        with patch.dict(sys.modules, {'pyvirtualcam': virtual}):
            self.assertIs(self.swap.open_vcam(1280, 720, lambda _: None), camera)
        virtual.Camera.assert_called_once_with(width=1280, height=720, fps=20,
                                               backend='unitycapture', device='Weechat Camera')


if __name__ == '__main__':
    unittest.main()