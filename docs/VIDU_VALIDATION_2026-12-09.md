# Swap Live par Vidu — validation du 9 décembre 2026

## Ce qui a été vérifié réellement
- Documentation officielle Vidu S2-Editing (temps réel) : création de session côté serveur avec la clé, connexion de contrôle avec l'accès de courte durée de l'appel, vidéo par Alibaba Cloud RTC, facturation 1 crédit par seconde de la connexion confirmée jusqu'au raccrochage.
- Kit officiel lancé sur le PC de l'utilisateur (8 et 9 décembre) : avatar reçu en direct, session de 1 min 44.
- Session créée puis raccrochée sans direct depuis le serveur du site : 0 seconde facturée.
- Essai complet avec le code du projet (logiciel Windows exécuté sous Linux, navigateur sans écran, webcam simulée par une photo de personne en mouvement) :
  - 1er essai : première image d'avatar après 12,3 s, 156 images en 12 s, 16 s facturées par Vidu ;
  - 2e essai : première image après 8,5 s, 75 images en 5 s (15 images/s), 9 s facturées ;
  - l'image reçue montre l'avatar à la place de la personne filmée, au format 960×540 ;
  - le micro n'est pas envoyé.
- Suivi en base de bout en bout (ouverture, bloc payé, fermeture, facture lue chez Vidu, ligne soldée) sur la vraie base, sans crédit.
- RunPod : 4 serveurs et 3 espaces de stockage supprimés à la demande de l'utilisateur.

## Ce qui n'a pas été vérifié
- Appel WhatsApp réel sur le PC Windows de l'utilisateur avec le nouveau logiciel (Edge/Chrome réel, vraie webcam, Weechat Camera).
- Durée maximale d'un appel : non documentée ; les accès sont valables 2 h 20. Le logiciel rouvre seul une session coupée par le service après plus de 10 minutes.
- Nombre d'appels simultanés autorisés par le compte Vidu (les packs payants annoncent 5) ; au-delà, le logiciel affiche « lignes occupées » sans débit.
- Le contrôle automatique de sécurité appelle le site publié : il n'agit qu'après publication.

## Règles en place
- 2 points par seconde, par blocs de 10 s, débités seulement après la première image d'avatar dans Weechat Camera.
- Un appel sans bloc payé depuis 90 s est coupé côté serveur ; les secondes facturées par Vidu au-delà de ce qui a été payé (tolérance de 45 s pour le démarrage) sont régularisées, et aucun nouvel appel ne s'ouvre tant qu'elles sont dues.
