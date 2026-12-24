# Moteur Weechat Swap Live (local, Windows 11)

Vrai face swap IA (InsightFace `inswapper_128`) exécuté sur votre PC via ONNX Runtime **DirectML** :
fonctionne sans carte NVIDIA (GPU intégré Intel/AMD), ~5–12 img/s attendues. Rien n'est envoyé ni enregistré.

## Installation (une fois)
1. Installer **Python 3.10** (python.org, cocher « Add to PATH »).
2. Installer **Microsoft C++ Build Tools** (option « Développement Desktop C++ ») — requis par insightface.
3. Double-cliquer `installer.bat`.

## Utilisation
1. Double-cliquer `demarrer.bat`, glisser une photo de visage (de face, nette, droits obtenus).
2. Le modèle (~530 Mo) se télécharge au premier lancement.
3. Dans WhatsApp / Zoom / TikTok Live Studio, choisir la caméra **OBS Virtual Camera**
   (pyvirtualcam utilise ce pilote déjà installé ; la future DLL Weechat le remplacera).

Options : `--det-size 640` (plus précis, plus lent), `--no-vcam` (aperçu seul), `--camera 1`.

## Statut
Non testé sur Windows depuis l'environnement de développement : à valider sur votre PC (noter les img/s affichées).

## Caméra portrait dédiée (application Windows actuelle)
L’installateur compile et enregistre deux appareils dans le même pilote :
- **Weechat Camera** conserve son identité et ses formats existants.
- **Weechat Camera Portrait** utilise un canal vidéo distinct et propose seulement 720×1280, 1080×1920 et 540×960, en RGB/RGBA. Le format par défaut est 720×1280 ; les demandes horizontales sont refusées.

Dans Swap Live ou Diffusion en boucle, choisir **Portrait · 9:16** envoie vers **Weechat Camera Portrait**. Sélectionner ce même nom dans l’application d’appel ; fermer puis rouvrir le navigateur après installation si la liste est ancienne. Si la caméra portrait manque, le logiciel ne remplace pas silencieusement sa sortie par une caméra horizontale.

Validation encore nécessaire : compilation et installation sur Windows, visibilité dans WhatsApp Web, format réellement négocié par le navigateur et réception PC → téléphone. Cela ne prouve ni la reconnaissance dans WhatsApp Bureau ni le plein écran imposé sur le téléphone. Les tests locaux ne lancent aucun appel Vidu et ne débitent aucun point.
