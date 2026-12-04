#!/bin/bash
# Installe les dépendances du moteur dans /workspace/venv (espace partagé) : tout serveur neuf démarre sans rien réinstaller.
set -e
cd /workspace
export PIP_CACHE_DIR=/workspace/.cache/pip
[ -x /workspace/venv/bin/python ] || python3 -m venv --system-site-packages /workspace/venv
PIP="/workspace/venv/bin/pip install -q"
$PIP -r /workspace/weechat/cloud/gateway/requirements.txt
grep -viE "^(gradio|matplotlib)" /workspace/LivePortrait/requirements_base.txt > /tmp/lp_req.txt
$PIP -r /tmp/lp_req.txt "onnxruntime-gpu==1.22.0" huggingface_hub
/workspace/venv/bin/python -c "import aiohttp, aiortc, av, cv2, numpy, torch, onnxruntime; print('deps ok', numpy.__version__, torch.__version__, onnxruntime.__version__, onnxruntime.get_available_providers())"
echo INSTALL_DONE
