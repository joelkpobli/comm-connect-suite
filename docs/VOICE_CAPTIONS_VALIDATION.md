# Voix importée et retour traduit — 9 décembre 2026

## Livré
- Windows : « Importer ma voix », consentement, envoi direct du fichier au fournisseur, préparation, choix « Ma voix importée », suppression.
- Échantillons : 30 secondes minimum, 10 Mio maximum, MP3/WAV/M4A/FLAC ; vérification locale de durée, y compris fichiers compressés.
- Sous-titres optionnels : capture du son de sortie Windows avec consentement, traduction inverse dans la langue de l'utilisateur, bandeau déplaçable. Les paroles ne sont pas écrites dans les journaux.
- Le casque par défaut de Windows doit être celui choisi dans WhatsApp. La capture porte sur tout le son de cette sortie : fermer les autres sources audio.
- Voix et sous-titres ont deux sessions Palabra distinctes, tracées sur l'appel et révoquées à sa fermeture. Si une révocation échoue, la clôture reste en attente pour que le contrôle de sécurité réessaie.
- Une voix par compte ; lorsque le quota fournisseur est plein, libération de la voix inutilisée depuis le plus longtemps, uniquement après au moins 7 jours. Si toutes les voix sont récentes, refus explicite. Modification des places protégée par verrou en base.
- Le tarif utilisateur reste 5 points/s ; le retour traduit n'ajoute pas un deuxième débit de points. Il utilise toutefois une seconde session du fournisseur : prévoir cette consommation dans le budget Palabra.

## Preuves
- API officielle de clonage testée réellement : échantillon synthétique de 36,6 s, envoi HTTP 204, voix prête après environ 15 s.
- Traduction FR→EN avec cette voix : 5,4 s de son reçu ; fréquence médiane 206,9 Hz, contre 204,3 Hz pour l'échantillon (indice technique, pas une garantie de fidélité perçue).
- Session simultanée EN→FR : « Hello, I'm calling to confirm our appointment for tomorrow morning. » → « Bonjour, je vous appelle pour confirmer notre rendez-vous de demain matin. » ; deuxième phrase également reçue.
- Les deux sessions ont été révoquées (204) et la voix d'essai supprimée (200), quota redevenu 10 places.
- 40 tests TypeScript et tests Python de la voix, de l'import et des sous-titres passés.
- Fenêtre Windows affichée sous Xvfb : choix de voix, affichage/masquage des modes, bandeau et bouton de démarrage toujours visible vérifiés. Aucun appareil physique n'a été simulé comme preuve de fonctionnement Windows.

## Non vérifié / restant
- Le projet utilise Supabase externe : l'outil de connexion de test a refusé de fournir une session. Le parcours complet connecté n'a pas pu être vérifié avec le vrai compte.
- Capture WASAPI du vrai son WhatsApp, vrai micro, VB-CABLE et voix personnelle de l'utilisateur : nécessitent son PC Windows.
- Publication du site et nouvelle compilation GitHub avant mise à jour automatique du logiciel ; livraison non annoncée tant qu'elle n'est pas confirmée.
- Le mouvement des lèvres reste celui de la webcam, pas une synchronisation phonétique à la voix traduite.
- Retour vocal au casque non construit : cette livraison est le retour en sous-titres demandé.
- Vérifier le solde et les tarifs API effectifs Palabra avant trafic publicitaire ; aucune promesse de latence maximale ou de marge fondée sur les tarifs de produits non API.
