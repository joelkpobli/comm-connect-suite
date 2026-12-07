# Image figée du moteur Swap Live : tout (dépendances, LivePortrait, poids) est dans l'image.
# Un serveur démarre start.sh directement, sans volume partagé ni installation au démarrage.
# Même base que l'environnement validé sur RTX 4090 (Python 3.12, PyTorch 2.8 / CUDA 12.8).
FROM runpod/pytorch:2.1.0-cu1281-torch280-ubuntu2404
ARG LIVEPORTRAIT_REF=9b294b3d0536135442ea73cb01e6cb3ca7029dd3
ENV PIP_NO_CACHE_DIR=1 DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends git ffmpeg libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
# Version exacte du moteur d'animation (MIT) : une image reconstruite reste identique.
RUN git init -q /opt/LivePortrait && cd /opt/LivePortrait \
 && git fetch -q --depth 1 https://github.com/KwaiVGI/LivePortrait "$LIVEPORTRAIT_REF" && git checkout -q FETCH_HEAD && rm -rf .git
COPY requirements.txt /opt/weechat/requirements.txt
# ONNX Runtime GPU reste à 1.22.0 : les versions suivantes demandent CUDA 13 et retombent sur le processeur.
RUN python3 -m venv --system-site-packages /opt/venv \
 && grep -viE "^(gradio|matplotlib)" /opt/LivePortrait/requirements_base.txt > /tmp/lp_req.txt \
 && /opt/venv/bin/pip install -q -r /opt/weechat/requirements.txt -r /tmp/lp_req.txt "onnxruntime-gpu==1.22.0" huggingface_hub
RUN /opt/venv/bin/python -c "from huggingface_hub import snapshot_download; snapshot_download('KwaiVGI/LivePortrait', local_dir='/opt/LivePortrait/pretrained_weights', allow_patterns=['*.pth','*.onnx','*.json'])"
COPY server.py liveportrait_engine.py idle_guard.py start.sh /opt/weechat/
COPY avatars/ /opt/weechat/avatars/
ENV PORT=8888 WEECHAT_ENGINE=liveportrait_engine LIVEPORTRAIT_DIR=/opt/LivePortrait WEECHAT_AVATAR_DIR=/opt/weechat/avatars
# La fabrication échoue ici si une dépendance manque : une image cassée n'est jamais publiée.
RUN cd /opt/weechat && /opt/venv/bin/python -c "import sys, numpy, torch, onnxruntime, server, liveportrait_engine; sys.path.insert(0, '/opt/LivePortrait'); from src.live_portrait_wrapper import LivePortraitWrapper; from src.utils.cropper import Cropper; assert numpy.__version__ < '2'; print('image ok', numpy.__version__, torch.__version__, onnxruntime.__version__)"
EXPOSE 8888
CMD ["bash", "/opt/weechat/start.sh"]
