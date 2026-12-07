#!/bin/bash
# Démarrage de l'image figée : garde d'inactivité en arrière-plan, puis le moteur vidéo.
cd /opt/weechat
(nohup /opt/venv/bin/python idle_guard.py > /tmp/idle.log 2>&1 &)
exec /opt/venv/bin/python server.py
