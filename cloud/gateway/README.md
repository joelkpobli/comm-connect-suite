# Weechat Cloud Live — passerelle GPU

Webcam (PC, capteur de mouvements) → WebSocket `/ws` (images JPEG) → serveur GPU → avatar animé → WebSocket → Weechat Camera.
Le WebRTC a été retiré le 7 décembre 2026 : le proxy du fournisseur ne relaie pas l'UDP, l'image n'arrivait jamais.

## Moteur `liveportrait_engine` (LivePortrait, MIT)
- L'utilisateur choisit un avatar du catalogue (`avatars/<id>.jpg`) : sa tenue et son décor restent ceux de l'avatar.
- La webcam ne fournit que les mouvements (tête, regard, bouche, expressions). Si le visage est perdu, l'avatar reste affiché, jamais la vraie webcam.
- Limite : anime un portrait / haut du corps. Pas de corps entier qui danse ou saute.
- Statut : chargement et animation vérifiés sur RTX 4090 le 4 décembre 2026, avec les exemples publics LivePortrait (21–26 images/s pour une animation, 13,7 images/s chacune pour deux animations simultanées). Les appels Windows/WebRTC et la caméra virtuelle restent à tester. `WEECHAT_ENGINE=passthrough` reste un test réseau, pas une animation.

## Image figée (démarrage sans installation)
- `Dockerfile` contient tout : dépendances, LivePortrait à une version exacte, poids, `server.py`, `idle_guard.py`. `start.sh` lance le garde puis le moteur ; rien n'est installé au démarrage et aucun volume partagé n'est nécessaire, donc n'importe quel centre de données convient.
- `.github/workflows/weechat-gpu-image.yml` fabrique et publie `ghcr.io/<propriétaire>/weechat-gpu:<numéro>` ; la fabrication échoue si un import du moteur manque.
- Le site l'utilise quand le secret `RUNPOD_FROZEN_IMAGE` désigne une étiquette numérotée ; sans lui, ou si RunPod ne peut pas placer l'image, il retombe sur le volume partagé ci-dessous.
- Statut : image non encore fabriquée ni essayée sur GPU ; le secret ne doit être défini qu'après un essai réel réussi.

## Installation partagée et démarrage
- Le volume réseau contient `/workspace/LivePortrait`, ses poids et `/workspace/venv`. `setup_runpod.sh` utilise `install_deps.sh` pour installer les dépendances dans cet environnement, pas dans le système temporaire du serveur.
- Image vérifiée : `runpod/pytorch:2.1.0-cu1281-torch280-ubuntu2404` (Python 3.12, PyTorch 2.8/CUDA 12.8). ONNX Runtime GPU est fixé à `1.22.0` : la version `1.32.0` demandait CUDA 13 et ralentissait la détection en retombant sur le CPU.
- Les serveurs créés utilisent l'environnement partagé, exposent 8888 et reçoivent uniquement l'adresse Supabase et la clé publique. Ils vérifient le jeton de l'utilisateur sur `/offer`.
- Un serveur neuf a répondu avec le moteur actif après 99 s, puis s'est supprimé sans appel après 384 s (délai de grâce et extinction RunPod compris). Aucun point n'est facturé pendant l'attente.
- Le garde interne supprime les serveurs créés à la demande (`WEECHAT_MANAGED=1`), car un serveur avec volume réseau ne peut pas être simplement mis en pause. Les anciens serveurs fixes ne sont plus sélectionnés par défaut : leur commande de démarrage doit être mise à jour avant configuration explicite.
- Un second contrôle côté site est armé en base à la création d'un worker, toutes les deux minutes, et se désarme après extinction du dernier worker. Son accès est réservé au planificateur ; les utilisateurs ne peuvent pas lire le jeton.
- Le fournisseur peut manquer de GPU : pas de garantie de démarrage immédiat. Deux animations simultanées ne prouvent pas quatre appels Windows.

## Validation restante
Réunir 3–4 utilisateurs avec des comptes distincts et des PC Windows : contrôler la file, la caméra virtuelle, les vraies images, les débits individuels et l'arrêt après fermeture brutale. Test reporté à la demande de l'utilisateur. Voir `docs/GPU_VALIDATION_2026-12-04.md`.
