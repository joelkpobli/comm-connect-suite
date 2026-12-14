# Écrans Windows — 14 décembre 2026

## Livré dans le code

Navigation dédiée : Swap Live Visuel, Voix & Traduction, Diffusion en boucle, Transformation vidéo. Chaque écran affiche son tarif ou son solde dédié ; changer d'écran pendant une session est refusé pour ne pas modifier le mode d'un appel déjà ouvert. Les points, packs, bonus, prix et compteurs serveur ne changent pas.

Voix & Traduction place les langues et la voix en tête des réglages. Le clonage existant reste accessible avec ses contrôles de consentement et de durée. Les lèvres restent pilotées par les mouvements réels, pas par les phonèmes traduits.

Les catalogues Windows reprennent les JSON du SaaS et ses photos locales historiques, avec leurs crédits et licences. CI prépare ce catalogue pour PyInstaller ; les photos CDN sont téléchargées gratuitement lors de leur affichage. Imports personnels locaux. Miniatures classées hommes/femmes/pose et salons/bureaux/hôtels/extérieurs ; défilement souris, boutons et révélation de l'élément au focus clavier.

Portrait et paysage sont distincts du cadrage image entière/remplir. La caméra virtuelle émet toujours dans les dimensions horizontales acceptées par Unity Capture ; portrait signifie une zone verticale dans ce cadre, pas un pilote caméra 9:16 ni une garantie de plein écran chez le destinataire.

**Arrière-plans : bordures uniquement.** Ni segmentation du personnage ni remplacement de son décor en direct. Le bouton Créer avec IA ouvre le Studio web existant, informe sur les jetons puis demande de télécharger/importer le résultat ; il ne lance aucune création payante.

Diffusion montre la première image du fichier avant démarrage, avec format/cadrage choisi. Les commandes et le solde sont réservés en pied du panneau, réglages défilables. Transformation utilise ses fichiers propres (ne remplace pas l'avatar d'appel ou le MP4 de diffusion), donne une estimation locale et conserve la validation tarif/durée côté serveur. Aucun traitement fournisseur réel lancé.

L'accueil décrit les deux modes, les formats de diffusion et le rendu Transformation restant à valider. Les autres outils web sont conservés.

## Vérifications

- Tk sous Xvfb : 1280×820 et 920×620, les quatre écrans, visibilité des boutons et du solde Studio, séparation des réglages de voix, refus de changement de mode pendant une session, aperçu portrait et navigation des miniatures au clavier. Captures examinées.
- Tests Python : catalogue partagé/conditionnement/licences, composition sans déformation et fond limité aux bordures, lecture Unicode ; tests voix et liaison vidéo en boucle locale. Aucun crédit fournisseur.
- Navigateur : accueil FR 1280×1800, puis 375/502/768 px, modes, notice de rendu, absence de dépassement horizontal et d'erreur de page.
- Tests du site : bibliothèque, catalogue et prix des packs inchangés.
- Image publique du catalogue réellement téléchargée et décodée.

## Ce qui reste à vérifier

La compilation GitHub de l'installateur après synchronisation n'a pas été observée ; aucun exécutable Windows n'a été créé dans Linux. L'auto-update existant prendra la release publiée par ce workflow, livraison non confirmée ici.

Micro, webcam physique, VB-CABLE, Weechat Camera dans un vrai appel WhatsApp, long live et génération réelle Transformation : attendent le PC de l'utilisateur, la publication et une génération payante explicitement autorisée. Tests simulés ne prouvent pas ces intégrations. Aucun tarif ni marge nette revalidé dans cette intervention.
