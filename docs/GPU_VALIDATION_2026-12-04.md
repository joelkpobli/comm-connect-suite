# Swap Live — validation du 4 décembre 2026

## Vérifié réellement

- Installation sur le volume réseau existant `ouyq13l7cg` : poids LivePortrait déjà présents, environnement Python et dépendances désormais persistants dans `/workspace/venv`.
- Image RunPod : `runpod/pytorch:2.1.0-cu1281-torch280-ubuntu2404`, Python 3.12, PyTorch 2.8/CUDA 12.8. ONNX Runtime GPU 1.22.0 fonctionne ; 1.32.0 cherchait CUDA 13 et retombait sur le CPU. L'installation fixe la version compatible.
- Animation avec les exemples publics LivePortrait : sortie distincte de la vidéo de conduite, expressions animées ; 26,5 images/s puis 21,1 images/s sur une autre machine RTX 4090 ; environ 1,26 Go de mémoire GPU mesurée. Deux animations parallèles : 13,7 images/s chacune. Mesures limitées aux exemples, pas une garantie de débit d'appel.
- Nouveau serveur créé avec le code de démarrage du site, sans réinstallation : moteur prêt après 99 s ; `/health` confirme LivePortrait ; `/offer` sans compte répond 401 ; serveur listé parmi les workers créés.
- Sans appel : le garde interne a supprimé ce serveur après 384 s au total. Suppression, pas pause, pour les workers avec volume réseau.
- Arrêt de secours côté site : `/api/public/gpu-sweep` refuse les appels sans jeton ou avec mauvais jeton (401) ; vrai jeton du planificateur accepté (200), sur le site de test puis en production sur `www.weechat.online` et l'adresse stable du planificateur. Aucune extinction n'a été provoquée sur une ressource de l'utilisateur.
- Base réelle : insertion d'un worker arme le contrôle ; absence de worker actif le désarme ; utilisateurs anonymes sans accès à la vérification ni au jeton ; données de test supprimées. Contrôle toutes les deux minutes uniquement quand un worker existe, jusqu'à 720 passages/jour si des workers restent allumés toute la journée. Ces passages consomment des ressources Supabase ; aucun coût Supabase additionnel précis n'a été mesuré.
- 316 tests automatiques réussis, dont règles d'admission, absence de débit pendant l'attente, arrêt/réessai et accès au contrôle de secours ; vérification syntaxique des scripts Python et Bash ; compilation du site sans erreur.

## Coût et état des ressources

- Solde avant : 5,9322313341 $. Après les essais : 5,4053079239 $. Différence totale : environ 0,53 $, légèrement au-dessus de l'estimation de 0,30–0,50 $.
- Tous les serveurs créés pour les essais ont été supprimés. Les deux anciens pods restent éteints ; aucun GPU laissé en marche.
- Les trois volumes existants ont été conservés. RunPod indiquait encore environ 0,007 $/h de stockage : GPU éteint ne signifie pas facture nulle.
- Remplacements activés dans `gpu_settings`. Les anciens pods ne sont plus utilisés par défaut, leur démarrage global-Python étant obsolète. Ils ne sont pas supprimés sans autorisation.
- Une création a été refusée faute de GPU disponible ; la tentative suivante a réussi. Pas de garantie de réveil instantané ni d'absence de rupture de capacité. L'adresse du volume impose sa région.

## Ce qui n'est pas validé

- 3–4 vrais appels simultanés depuis Windows avec comptes distincts, image dans WhatsApp et débit individuel des points : l'utilisateur a reporté cet essai à plus tard.
- Connexions WebRTC réelles, latence bout en bout, sortie Unity Capture et arrêt après fermeture brutale d'un PC.
- LivePortrait anime le portrait, pas les jambes ou tout le corps. L'installation ne change pas cette limite.
- Aucun avatar utilisateur ni caméra réelle n'a été envoyé pendant les essais. Les images de contrôle sous `/tmp` venaient des exemples publics ; aucun enregistrement utilisateur.
- Publication demandée puis accès du planificateur à la nouvelle fonction publiée confirmé : réponse HTTP 200 avec `ok=true` reçue par `pg_net`. La ligne de test a ensuite été supprimée et le planificateur désarmé ; base finale sans worker ni session ouverte.
- Dernière compilation Windows observée : numéro 32, réussie. Les modifications déclenchent une nouvelle compilation après synchronisation GitHub ; le nouvel installateur et sa réception par auto-update restent à confirmer.
- Protection des mots de passe compromis Supabase toujours désactivée (constat préexistant), à activer séparément dans le compte Supabase externe.