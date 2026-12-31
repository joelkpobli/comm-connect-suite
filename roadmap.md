## Lisibilité du logiciel (25 décembre, 18 h)
- [x] Menu lisible, Motion Transfer, colonnes plus larges et conseils compacts
- [x] Tenue choisie visible séparément, sans génération ni appel payant
- [x] Contrôle visuel local à 920 et 1473 px, grossissements 100 / 125 %, tests des écrans

## Demandes du 25 décembre (soir)
- [x] Filtre du fournisseur vidéo en mode souple (vidéo, photo parlante, Swap Live)
- [x] Catalogue de tenues classé (pulls, maillots, africains, vestes, chic) + imports ajoutés à la liste
- [x] Onglet « Mes avatars »
- [x] Logiciel plus aéré (imports larges, couleurs par écran), captures ChapCam comme modèle
- [x] E-mail : maintenance terminée, relancer le logiciel (nouvel envoi)
- [x] Maintenance globale désactivée par le propriétaire
- [ ] Publier, vérifier la compilation Windows, essayer une tenue dans un vrai appel (attend le propriétaire)
- [ ] Resend à reconnecter dans le nouvel espace avant tout envoi

## Refonte du 25 décembre 2026
- [x] Nouveaux tarifs sur le site, les paiements et Whop (11 nouveaux plans carte)
- [x] Cadeaux : 10 min Swap Live à l’activation caméra, 1 min audio d’essai
- [x] Message Vocal (essai réel du service réussi)
- [x] Site : accueil, menu, tableau de bord, Studio Caméra, retrait Restyle et transformation web
- [x] Logiciel Windows : écran Voix & Traduction, avatars, Studio Caméra, nouvelles durées (tests sur écran simulé)
- [ ] Publier le site puis vérifier avec un compte connecté : Message Vocal, tableau de bord, achats
- [ ] Vérifier la compilation Windows et essayer sur le PC

- [x] SEO/GEO base
- [x] Google Tag Manager GTM-NKS4JNBM
- [ ] Search Console / Bing
- [x] Partenaires pied de page (Grey, Wise, Volet en liens de parrainage)
- [ ] Modèles e-mails transactionnels (reçu créé, envoi réel à vérifier)
- [x] Modèle de bienvenue non promotionnel enregistré pour aperçu dans Plus → E-mails.
- [x] Bienvenue raccordé à la première connexion après confirmation (nouveaux comptes uniquement), destinataire vérifié et référence anti-doublon ; suppression respectée.
- [ ] Bienvenue : publication et essai réel avec une nouvelle inscription à confirmer ; aucun envoi de test aux membres existants.
- [x] Modèles découverte Swap Live et diffusion enregistrés pour aperçu dans Plus → E-mails, sans tarifs ni test gratuit.
- [x] Modèles remerciement d’achat, encouragement, avis en étoiles et boîte à idées, en français et en anglais ; bienvenue envoyé dans la langue du membre.
- [ ] Découverte Swap Live et diffusion : encore en français seulement.
- [x] Notes en étoiles et idées : page /avis, enregistrement pour les membres connectés, onglet Avis de l’espace fondateur, WhatsApp en parallèle.
- [ ] Avis : enregistrement réel à vérifier avec un compte connecté après publication.
- [ ] Envoi automatique (remerciement, encouragement, avis, idées) : non raccordé ; attend un service d’envoi marketing.
- [ ] Envoi des découvertes et relances : attend connexion au service marketing et accord sur les contacts/consentements avant tout transfert ou envoi.
- [x] Modèles e-mails d’authentification (6 créés et rendus ; activation à la publication)
- [ ] Finitions packs
- [x] Transformation totale : plafond 15 s et 5 points/s, packs inchangés, tests automatisés validés
- [ ] Essai réel Transformation totale depuis un compte connecté, après publication (site et logiciel Windows).
- [x] Selected security fixes: prepaid translation enforced, self-granted audio/tokens blocked, payment-token logging removed (57 regression tests passed)
- [ ] Leaked-password protection: requires enabling the setting in the external Supabase dashboard (Pro plan or above)
- [x] Selected monitoring findings: Whop request corrected to plan_id/mode=payment; historical PayDunya issue stale against current disabled UI and fail-closed server gate; no settled payments or credentials changed.
- [ ] Live Whop checkout verification: blocked by unavailable signed-in session for the external Supabase project; no purchase or charge authorized.
- [x] Whop rejection fixed: variant_id accepted by live API (no real payment made).
- [ ] Signed-in Whop checkout test: needs real user session on published site.
- [ ] PayDunya: investigate current availability without bypassing its explicit enablement gate.
- [x] Pricing and dashboard simplified; public pricing checked 375–1440 px without overflow.
- [x] Swap Live Studio bonuses 6 / 24 / 72 / 168 / 720 h deployed.
- [x] Studio packs (3 000 / 10 000 / 50 000 FCFA) and 72 h camera bonus deployed on a separate ledger.
- [ ] New Windows build + real PC test of Studio hours.
- [ ] Direct camera licence purchase button and checkout return navigation: implement and verify.
- [x] Add official logos for all seven opportunity partners to the page and footer, preserving affiliate links; verified 375 / 502 / 768 / 1024 / 1440 px and affiliate regression tests.
- [x] Automatisation Swap Live : attribution atomique, file d'attente, réutilisation et arrêt après 3 minutes (réglages gpu_settings) ; 14 vérifications réelles en base + 17 tests automatiques ; tarifs et packs inchangés.
- [x] Clé RunPod avec droit d'écriture enregistrée ; démarrage, arrêt, création et suppression acceptés par RunPod (essais réels).
- [x] Contrôle « moteur prêt » : le proxy RunPod répond 403 aux agents Python par défaut ; le contrôle se fait côté serveur avec un agent nommé.
- [x] Ancien serveur fixe retiré de la sélection par défaut : démarrage obsolète, ressources d'origine conservées et éteintes, utilisation des remplacements.
- [x] Moteur et dépendances installés sur l'espace partagé ; ONNX Runtime GPU 1.22.0, chargement et animation vérifiés ; serveur neuf prêt en 99 s, suppression autonome après 384 s ; remplacements activés en base.
- [x] Second filet d'arrêt : accès réel 200/401 vérifié sur le site publié ; appel du planificateur réel reçu en production (200), données de test supprimées et planificateur désarmé ; aucun travail permanent quand tout est éteint.
- [x] Publication demandée, puis nouvelle fonction d'arrêt vérifiée sur www.weechat.online et l'adresse stable du planificateur.
- [ ] Nouvelle compilation Windows puis auto-update : déclenchement configuré sur les modifications GPU ; livraison du nouvel installateur à confirmer après synchronisation GitHub (dernière version vérifiée : 32).
- [x] Image figée du moteur vidéo : GitHub #1 réussi, image publique ghcr.io/joelkpobli/weechat-gpu:1 ; essai RunPod réel le 7 décembre 2026, moteur liveportrait_engine prêt après 234 s, serveur temporaire supprimé, coût observé 0,044 $. RUNPOD_FROZEN_IMAGE enregistré avec ce tag précis ; aucune modification des anciens serveurs éteints.
- [x] Image figée prise en compte sur le site publié : appel Windows réel du 7 décembre 2026 à 20:27 UTC, serveur prêt en environ 4 minutes et session active.
- [x] 520 points rendus au compte fondateur (26 blocs débités le 7 décembre sans image), référence unique.
- [x] Liaison vidéo par WebSocket et débit à la première image : essai réel le 7 décembre 2026 sur un serveur de l'espace partagé (prêt en 43 s, avatar reçu 2,3 s après, 15 images/s, compte refusé sans débit), coût 0,01 $ ; espace partagé mis à jour avec le nouveau serveur.

- [x] Swap Live par Vidu : session ouverte côté site, liaison dans le logiciel Windows, débit à la première image, arrêt de sécurité. Essai réel du 9 décembre 2026 (webcam simulée) : avatar reçu en 8 à 12 s, environ 15 images/s, 25 crédits Vidu facturés pour 17 s de direct ; suivi en base vérifié de bout en bout sans crédit.
- [ ] Publier le site (active l'ouverture d'appel Vidu et le contrôle de sécurité) : attend l'utilisateur.
- [ ] Nouvelle compilation Windows puis appel WhatsApp réel sur le PC de l'utilisateur avec Vidu : attend la publication et l'utilisateur.
- [ ] Durée maximale d'un appel Vidu : non documentée (accès valables 2 h 20) ; à observer sur un long appel.
- [x] RunPod : les 4 anciens serveurs et les 3 espaces de stockage supprimés à la demande de l'utilisateur (9 décembre 2026).
- [x] Ancien code RunPod retiré du projet (serveurs, file d'attente, image figée, carte de l'espace fondateur remplacée par Vidu).

- [x] Nouvelle grille des packs (9 décembre 2026) : 720 / 2 400 / 6 000 / 12 000 / 24 000 points, prix inchangés ; durées affichées calculées depuis les points.
- [x] Deux modes Swap Live côté serveur : Visuel 2 points/s, Voix & Traduction 5 points/s ; mode fixé à l'ouverture de l'appel ; tests automatiques verts.
- [x] Voix traduite : essai réel Palabra du 9 décembre 2026 (phrase française synthétique, pas de micro réel) — FR→DE voix aiguë ≈ 220 Hz, FR→EN voix grave ≈ 103 Hz, voix environ 1 s après la fin de phrase. Fermeture de session par le serveur vérifiée (204).
- [x] Application Windows : choix du mode, de la voix (féminine/masculine) et des 48 langues ; fenêtre vérifiée sur écran simulé ; micro, « CABLE Input » et WhatsApp non testés (impossible hors Windows).
- [ ] Essai réel du mode Voix & Traduction sur le PC de l'utilisateur : attend la publication, la nouvelle version Windows et VB-CABLE.
- [x] Mode Voix ouvert à tous les comptes et affiché sur le site (décision de l'utilisateur du 9 décembre 2026, avant l'essai réel sur PC).
- [x] Sous-titres traduits : retour EN→FR vérifié avec audio synthétique, bandeau Windows vérifié sur écran simulé, arrêt/revocation et consentement testés.
- [x] Voix importée : import réel de 36,6 s prêt en ~15 s, voix utilisée en FR→EN, suppression réelle vérifiée ; formulaire et liste Windows, limites 30 s/10 Mo, quota et suppression après 7 jours testés.
- [ ] Solde Palabra : 30 minutes restantes le 9 décembre 2026 ; le mode Voix en consomme une par minute d'appel ; recharge = décision de l'utilisateur.

- [ ] Validation sur le PC : import de sa voix et sous-titres du vrai son WhatsApp ; bloqueur = accès Windows physique, publication et nouvel installateur.
- [x] Studio IA : clé Replicate reconnue, schémas des modèles vérifiés sans dépense ; création d’images ouverte, autres créations bloquées avant débit faute de licence commerciale vérifiée.
- [x] Transformation vidéo ouverte (site et logiciel Windows) : licence Apache 2.0 de Wan 2.2 vérifiée, qualité 480p car le 720p coûte 0,05 $/s, soit autant que 5 points/s ; choix qualité/prix demandé à l'utilisateur.
- [x] Transformation vidéo passée sur Vidu (24 décembre 2026) : 720p, 5 points/s inchangés, remboursement si la création échoue ; deux essais réels chez Vidu (MP4 4 s et MOV 2 s), son conservé.
- [ ] Transformation vidéo : points non rendus si l'utilisateur quitte la page avant qu'une création échoue.
- [ ] Studio IA : création réelle avec compte connecté et crédits fournisseur ; bloqueurs = session externe inaccessible aux tests et aucun traitement payant lancé.
- [ ] Swap Photo et photo parlante : obtenir la confirmation des licences commerciales avant ouverture.
- [x] Cadrage (image entière / remplir le cadre) pour Swap Live et Diffusion en boucle, netteté 720p / 1080p pour la diffusion, conseil selon la forme de la vidéo ; 6 tests, fenêtre vérifiée à 1180×760 et 920×620.
- [ ] Nouvelle version Windows puis essai réel du cadrage et de la netteté dans WhatsApp : attend l'utilisateur (taille demandée par WhatsApp à Weechat Camera non mesurable d'ici).
- [ ] Mouvements saccadés de l'avatar en Swap Live : cause non établie, à mesurer sur le PC de l'utilisateur (images par seconde affichées, lumière, webcam).
- [x] Maquette Studio création vidéo et nouvelle grille de jetons séparées des ventes : fichiers locaux, sélection d'extrait jusqu'à 30 s, trois outils présentés sans génération ni débit.
- [ ] Activer nouvelle grille Jetons IA : attend validation de rentabilité par tâche, montants en devises, nouveaux tarifs Whop et protection des commandes déjà ouvertes ; packs Swap Live inchangés.
- [ ] Studio Vidu : essai réel autorisé et capacités à valider avant activation ; documentation Motion Control limitée à une personne (3–30 s), multi-personnages non confirmé. Aucun coût payé autorisé.
- [ ] Comparatif avant/après : attend un vrai résultat validé et les droits des médias ; aucune publicité de résultat fictif.

## Réorganisation Windows (14 décembre)
- [x] Quatre écrans dédiés, réglages de voix et bibliothèque réutilisée du SaaS.
- [x] Formats portrait/paysage composés dans une sortie caméra horizontale, aperçu de diffusion et import.
- [x] Fenêtres 1280×820 et 920×620, tests de cadrage/voix/liaison locale ; textes publics clarifiés.
- [ ] Remplacement du décor de la personne en direct : attend une liaison validée (non annoncé comme disponible).
- [ ] Essai physique Windows des quatre modes et transformation réelle : attend le PC et une génération autorisée.

- [ ] Livraison du nouvel installateur Windows : attend la compilation GitHub après synchronisation ; aucune livraison vérifiée dans cette conversation.

- [x] Remplacer les silhouettes rejetées par 30 portraits réels au format 3:4, avec leur décor, dans le catalogue partagé SaaS / Windows.
- [ ] Vérifier le catalogue sur la version Windows livrée au propriétaire : attend la nouvelle compilation et son PC.

- [x] Avatars style selfie / appel vidéo (14 décembre 2026) : 29 photos réelles au format paysage, site et logiciel ; anciens portraits posés retirés.
- [x] Écran Swap Live Windows : vraie caméra dans son cadre à gauche (avant et pendant l'appel), avatar en grand, carrousel carré avec avatar actif entouré ; vérifié sur écran simulé.
- [ ] Retour de la vraie caméra pendant un appel réel : à confirmer sur le PC de l'utilisateur (deuxième lecture de la webcam par la fenêtre de liaison, non essayée avec le service vidéo réel).

## Son de la diffusion et activation caméra (14 décembre)
- [x] Aperçu vidéo avec son sur le PC, sans diffusion ni débit ; double écoute PC et sortie d’appel pendant la diffusion.
- [x] Bouton d’activation de Weechat Camera sous le grand écran, état de licence et accès achat ; diffusion bloquée sans licence.
- [x] Tests audio, aperçu sans caméra ni débit, activation/licence et non-régression Windows passés ; fenêtres 1280×820 et 920×620 vérifiées sous écran simulé.
- [ ] Écoute et synchronisation réelles dans WhatsApp : attend le nouvel installateur et le PC Windows du propriétaire.

## Diffusion en direct vers les réseaux (14 décembre)
- [x] Droits de diffusion par compte (rediffusion, direct caméra), 60 jours offerts à l'activation de la caméra, une seule fois par compte ; comptes déjà licenciés servis.
- [x] Logiciel Windows : écrans « Rediffusion en direct » et « Direct caméra et écran », destinations multiples, clés gardées sur le PC ; diffusion locale réelle vers deux récepteurs testée.
- [ ] Vente des formules validées (7 jours, 30 jours, 1 an ; une diffusion ou les deux) sur la page Recharge, Mobile Money et carte : à construire avant la fin des 60 jours offerts.
- [ ] Afficher la date de fin de diffusion dans l'espace compte du site.
- [ ] Essai réel vers YouTube / Facebook / TikTok et capture caméra, écran et micro sur un vrai PC Windows : attend le nouvel installateur et les clés de diffusion du propriétaire.

## Plein écran Swap Live (16 décembre)
- [x] Bouton et double-clic pour agrandir uniquement l’avatar ; retour par Échap/clic ; images successives et absence de nouveau débit vérifiées sous écran simulé.
- [ ] Livraison Windows et confirmation sur le PC : attend la compilation du nouvel installateur et le PC du propriétaire.

## Relance des comptes non confirmés
 - [x] Google prioritaire à l'inscription ; accès au tableau de bord uniquement si Supabase renvoie une session réelle (tests simulés).
 - [ ] Accès immédiat par e-mail : attend la désactivation de « Confirm email » par le propriétaire dans Supabase, puis une inscription réelle ; aucun compte existant confirmé artificiellement.
- [x] Actions manuelles : aperçu FR/EN, copier, renvoyer la confirmation officielle, aide personnalisée unique par compte ; statut recontrôlé et accès administrateur obligatoire.
- [ ] Réception réelle : à vérifier après publication avec une relance choisie par le fondateur ; aucun membre contacté pendant les tests.

## Test Facebook et Instagram (19 décembre)
- [x] Déclaration de catégorie spéciale : aucune, réponse explicite du propriétaire.
- [x] Vidéo paysage conservée et déclinaison verticale montée, contrôlées et transférées à Meta.
- [ ] Création en pause : attend validation des deux vidéos et du texte publicitaire.
- [ ] Lancement : attend aperçu validé, budget/schedule acceptés par Meta et approbation distincte ; aucune dépense déclenchée.

## Thèmes (19 décembre)
- [x] Sélecteur trois palettes sur site et logiciel Windows, sans modifier les médias ou appels.
- [x] Contrastes et menu clavier du site vérifiés à 375 / 502 / 1280 px ; changement des couleurs Tk testé sans appel.
- [ ] Vérifier la fenêtre Windows complète et le thème pendant un appel sur PC : attend nouvel installateur.
- [ ] Livraison Windows : attend nouvel installateur et validation sur PC.

## Profil et langues (19 décembre)
- [x] Accès propriétaire au profil et stockage privé des photos ajoutés.
- [x] Drapeaux et menu du profil ; choix d’avatar/photo enregistré dans le SaaS (actions testées automatiquement).
- [x] Nom et photo reliés au profil propriétaire dans Windows à la connexion et à l’actualisation ; lecture testée, affichage du nom/avatar testé en fenêtre simulée.
- [x] 14 tests web et 3 tests Windows passés ; drapeaux/menu contrôlés à 375 / 768 / 1280 px dans les trois thèmes, compilation OK.
- [ ] Enregistrement et synchronisation réels avec compte connecté, photo dans la fenêtre Windows complète : session externe indisponible ici ; attend publication, installateur et PC du propriétaire.
- [ ] Publication et livraison Windows : attend décision du propriétaire et nouvel installateur.

## Décor du Swap Live (20 décembre)
- [x] Deux choix avant l'appel dans le logiciel Windows (décor de l'avatar par défaut, ou décor réel), transmis au serveur et à la consigne envoyée au service vidéo ; tests web et Windows passés.
- [ ] Vérifier dans un vrai appel que chaque choix donne bien le décor attendu : attend publication du site, nouvel installateur Windows et test du propriétaire (consomme des crédits du service vidéo).

## Guide audio Windows (20 décembre)
- [x] Explication distincte des deux Swap Live, guide VB-CABLE et vérification locale avec lien officiel, sans modifier les appels.
- [ ] Affichage complet et son dans un vrai appel Windows : attend le nouvel installateur et le PC du propriétaire.
- [x] Publicité verticale FR « appel WhatsApp avec avatar » (22 s) : rejetée par le propriétaire le 20 décembre 2026 (montage trop transformé).
- [x] Publicité FR en extrait brut de l'écran (52 s, voix off masculine, contacts floutés, logos des réseaux, sous-titres) livrée dans les Fichiers.
- [x] Version anglaise (texte court validé) : 52 secondes, mêmes images/flous/logos, narration masculine générée avec consigne d’accent nigérian puis ralentie, 22 sous-titres stables ; décodage et toutes les lignes contrôlés, livrée dans les Fichiers.
- [ ] Validation à l’écoute de l’accent nigérian et du débit : attend le propriétaire, aucune écoute disponible ici.

## Déclinaisons verticales (20 décembre)
- [x] Versions FR/EN 1080×1920 livrées : écran complet sans rognage, sous-titres hors démonstration, 56 images contrôlées, décodage complet et audio identique aux versions validées.

## Ajouts inspirés de Facevo (21 décembre)
- [x] Bouton de décor posé sur l'aperçu (remplace les deux cases), refusé pendant un appel ; fenêtre testée sur écran simulé.
- [x] Tenue de l'avatar : image importée avant l'appel, envoyée avec l'avatar, sans point en plus ; tests web et Windows passés.
- [ ] Vérifier dans un vrai appel que la tenue et le décor choisis sont bien rendus : attend publication du site, nouvel installateur et test du propriétaire (consomme des crédits du service vidéo).
- [x] HD / Full HD reliés du choix Windows à S3 et à Weechat Camera (1280×720 / 1920×1080), worker non limité à 960 px ; chaîne locale et vrai navigateur avec service simulé vérifiés.
- [x] Fenêtre initiale agrandie, Vue large et Plein écran ; choix de décor nommé sur l’aperçu et expliqué avant l’appel, contrôles testés à 920 / 1280 / 1600 px.
- [x] Arrière-plans reliés comme deuxième image de référence au démarrage ; choix fixé, avatar + décor ou avatar + tenue (pas trois images), tests API et Windows passés.
- [ ] Valider HD / Full HD et décors dans un vrai appel : attend site publié, installateur et PC Windows.
- [ ] Galerie de tenues prêtes à l'emploi : attend des images de vêtements libres de droits ou fournies par le propriétaire.

- [x] Programme d'affiliation : page /affiliation FR/EN, dossier de candidature, validation et retraits dans l'espace fondateur, 20 % une fois sur le premier pack, 5 % au filleul par Mobile Money, licence caméra exclue ; règles testées automatiquement.
- [ ] Affiliation : parcours complet avec un vrai compte (dossier, validation, achat d'un filleul, retrait) à vérifier après publication.
- [ ] Affiliation : remise de 5 % au paiement par carte (demande un code de réduction ou des offres réduites chez Whop).
- [ ] Affiliation : e-mail présentant le programme aux nouveaux inscrits ; attend le service d'envoi marketing.
- [x] Affiliation : frais d'envoi des retraits déduits du gain de l'affilié, indiqué sur la page et dans l'espace fondateur.
- [x] Ancien numéro du Bénin : vérifié, il n'apparaît plus nulle part dans le site ni les e-mails (test automatique en place).
- [x] Assistant Weechat construit : guides, DeepSeek et tickets.

## Assistant et invitation affiliation (21 décembre 2026)
- [x] Modèle d'invitation affiliation FR/EN, aperçu uniquement : l'envoi promotionnel ne peut pas utiliser le service d'e-mails de l'application.
- [ ] Envoi de l'invitation aux nouveaux inscrits : attend un service marketing et le consentement des destinataires.
- [x] Assistant Weechat FR/EN : guides gratuits, question réelle DeepSeek et ticket enregistré vérifiés ; onglet Tickets réservé au fondateur.
- [ ] Vérification de lecture et traitement des tickets dans un compte fondateur : attend une session connectée.
- [x] DeepSeek reconnecté dans le nouvel espace ; réponse réelle vérifiée.
- [ ] Meta Ads et Resend dans le nouvel espace : cartes de connexion déclinées, attend le propriétaire.

## En-tête public (22 décembre)
- [x] Logo à gauche, commandes à droite ; affiliation et numéro virtuel visibles sans menu ; sept largeurs de 375 à 1920 px, menu mobile, changement FR/EN et destinations vérifiés.
- [x] DeepSeek reconnecté dans le nouvel espace avec la clé du propriétaire.

## Ajustements Assistant (22 décembre)
- [x] Questions directes sans case DeepSeek, deux canaux de démonstration et guides TikTok / configuration FR-EN : dix tests passés, interface vérifiée à 375 / 502 / 1280 px ; aucun appel IA payant lancé.
- [x] DeepSeek : clé du propriétaire enregistrée dans DEEPSEEK_API_KEY et appel direct sans connecteur ; dix tests automatiques passés. Réponse réelle à vérifier après publication.

## Suivi SebPay (22 décembre)
- [x] Signature officielle et secret dédié, journal, réconciliation réservée au fondateur et agrégation de toutes les ventes corrigés.
- [x] 450 tests réussis ; signature officielle et refus des signatures altérées vérifiés sur le serveur de l’aperçu ; revue indépendante sans défaut majeur. Affichage connecté testé automatiquement, sans session fondateur réelle disponible.
- [ ] Rattraper l’achat audio réel : attend l’identifiant de session SebPay du propriétaire.
- [ ] Publication et renvoi du webhook réel depuis SebPay : attend le propriétaire.

### Règle vérifiée
Un paiement confirmé doit donner les droits de son offre une seule fois et apparaître une seule fois dans les ventes, indépendamment de l’ordre webhook / retour client / revérification.
- Checkout Mobile Money, webhook et retour : code lu, signature corrigée, enregistrement à l’ouverture, livraison vérifiée et référence stable.
- Recharge : code lu, revérification des sessions ouvertes du propriétaire à la visite, actualisation des soldes.
- Fondateur (vue d’ensemble, Paiements, Utilisateurs) : code lu, offres audio nommées, achats sans points comptés via journal, vérification réservée à l’admin.
- Carte Whop : code lu, livraison partagée et journal ajouté après confirmation ; paiement carte réel non essayé.
- Attribution des points, minutes, heures Studio, pass et licence : code et fonctions de crédit lus ; références uniques préservées, validité ancrée au crédit d’origine.
- Affiliation et reçus : code lu, référence de paiement conservée ; aucune campagne ni envoi manuel déclenchés.
- Tableau de bord, historique des points et Windows : code lu, soldes issus des mêmes livres de comptes ; historique explicitement limité aux points, pas une liste des achats audio.
- Aucun rattrapage de paiement réel lancé sans référence ; paiements réglés et réglages existants laissés inchangés.

## Démonstrations avant activation caméra (24 décembre)
- [x] Retirer l’ancien extrait 45 s rejeté ; présenter le guide avec sa durée et ses trois étapes avant lecture.
- [x] Remplacer le montage 80 s par la première vidéo complète 3 min 35, sans coupe ni compression, avec voix originale et présentation des étapes.
- [x] Intégrer les démonstrations sur Recharge, tableau de bord et téléchargement ; distinguer licence, 60 jours réseaux et 72 h boucle.
- [x] Vidéo complète 3 min 35 lue réellement dans le navigateur à sa résolution originale (1906 × 1022) ; présentation sans débordement à 375 / 502 / 768 / 1280 px.
- [ ] Vérification à l’écran de Recharge et du tableau de bord connecté : attend le compte du propriétaire ; aucun jeton de connexion disponible ici.
- [ ] Deuxième vidéo (suite) : attend le vrai appel WhatsApp fourni par le propriétaire.
- [ ] Véritable captation 4K : nécessite un enregistrement source 4K ; la version agrandie validée est utilisée en attendant.

## Amélioration de la démonstration (24 décembre)
- [x] Version agrandie 3840 × 2160 avec netteté légère, son inchangé et aucune coupe, pour comparaison seulement.
- [x] Images comparées, décodage complet, durée 3 min 35, audio identique et lecture navigateur vérifiés ; vidéo fournie pour comparaison.
- [x] Version améliorée validée par le propriétaire et intégrée au lecteur partagé (Recharge, tableau de bord et téléchargement) ; mise en ligne publique à la publication.
- [x] Nouvelle source lue dans l’aperçu à 375 et 1280 px : 3840 × 2160, durée complète 214,97 s, chargement au clic et aucun débordement.

## Relances caméra (24 décembre)
- [x] Trois modèles marketing FR/EN (1 h / 24 h / 72 h), enregistrés pour aperçu ; avantages séparés et liens de démonstrations, Telegram, chaîne WhatsApp et assistance.
- [x] Relances interdites dans le service d’e-mails de l’application ; aucun déclencheur, aucune campagne ni envoi activés.
- [x] Joel’s Resend lié ; mail.weechat.online vérifié pour l’envoi par lecture réelle via les identifiants de l’application, sans e-mail envoyé ni contacts transférés.
- [x] Trois aperçus protégés prêts ; six rendus FR/EN vérifiés à 375 et 1280 px ; 18 tests passent et revue indépendante sans défaut majeur.
- [ ] Activer la séquence et le rattrapage : attend vidéo d’appel WhatsApp validée, consentements et désinscription, contrôle avant chaque envoi (achat réalisé, doublons et dernier rappel), puis accord du propriétaire.

## Solde Vidu avant appel (24 décembre)
- [x] Contrôle en lecture seule avant ouverture ; comptes sous 120 crédits ignorés, solde inconnu bloquant, appel en cours inchangé.
- [x] 35 tests ciblés passés après correction du format officiel Token ; soldes réels 3 / 1 000 / 1 000, API 2 sélectionnée avec le contrôle réel sans ouverture d’appel payant. Suite complète précédente : 468 tests passés.
- [ ] Appel réel après publication : attend le propriétaire sur Windows.

## Formats et aperçu Windows (24 décembre)
- [x] Profils d’utilisation, sorties portrait/paysage cohérentes pour Swap Live et boucle, préparation du pilote avec formats verticaux annoncés, cadrage plein cadre pour les directs.
- [x] Aperçu immédiat des références de décor avant appel, sans génération ni débit ; choix verrouillés pendant l'appel. Le résultat avatar + nouveau décor n'est pas simulé.
- [x] Tests de cadrage, flux vertical réellement reçu en local et fenêtre Windows simulée à deux tailles d'écran.
- [ ] Livraison du pilote et validation WhatsApp/Messenger/TikTok/YouTube/Facebook sur PC réel : attend compilation GitHub et PC du propriétaire.
- [x] Prévisualisation gratuite de l’avatar préparé dans un nouveau décor : masque validé et composition locale, distincte du rendu animé ; imports et autres avatars gardent l’aperçu de référence.

## Essais de décors proportionnés (24 décembre)
- [x] Définir deux compositions : bureau proche en paysage et salon intime en portrait ; avatar et proportions à préserver.
- [x] Deux essais approuvés générés et examinés : bureau paysage 1792×1008 et salon portrait 1008×1792 ; aucun appel Vidu ni changement du catalogue.
- [ ] Validation du rendu par le propriétaire avant intégration ; le portrait conserve trop d’espace au-dessus de la tête, et les images générées ne garantissent pas une conservation pixel-identique de l’avatar.

## Changement interactif de décor avant appel (24 décembre)
- [x] Demande confirmée : montrer l’avatar dans le nouveau décor dans le grand aperçu, pas ajouter deux photos au catalogue.
- [x] Vérifier le chemin actuel : update_scene_preview affiche une référence séparée ; refresh conserve la photo originale ; aucune composition avatar + décor gratuite n’est disponible dans ce chemin.
- [x] Accord reçu pour les détourages préparés de qualité : premier avatar (salon) retenu ; cuisine rejetée pour les reflets dans les cheveux. Catalogue original préservé.
- [x] Composition locale instantanée branchée au grand aperçu, bibliothèque ou pièce réelle ; conservation de la photo originale pour l’appel, imports non préparés sans détourage automatique, masques inclus dans l’installateur sans modèle supplémentaire.
- [x] 29 tests ciblés (composition, catalogue, fenêtre, contrat d’appel et cadrage) ; deux décors avec la vraie photo, portrait et absence de débit vérifiés dans la fenêtre sous Xvfb. Intérieur de l’avatar inchangé, aucun modèle installé chez l’utilisateur.
- [ ] Vérification de cette version installée sur Windows : attend compilation GitHub et PC du propriétaire ; rendu animé non testé, aucun appel payant lancé.
- Étude coût/conservation (24 décembre) : génération Vidu non retenue ; masque salon préparé gratuitement et retenu, cuisine rejetée. Aucun modèle ni génération ajoutés au logiciel.
- [x] Transformation vidéo : choix du décor (photo ou vidéo) sur le site et le logiciel ; essai réel Vidu de 4 s validé (lèvres, décor, son d’origine).
- [ ] Transformation vidéo : parcours complet depuis un compte connecté et depuis le logiciel Windows à tester après publication.

## Caméra portrait dédiée (24 décembre)
- [x] Ajouter le second appareil 9:16, conserver l’identité de la caméra habituelle et sélectionner la sortie suivant le format ; nom adapté affiché dans Swap Live et Diffusion en boucle.
- [x] Formats et refus horizontal exécutés en C++, patch appliqué à la source officielle, sélection de caméra testée, 33 tests cadrage/son/décor et fenêtre Tk simulée validés ; aucun appel payant.
- [ ] Compilation/livraison Windows puis essai WhatsApp Web PC → téléphone : attend GitHub et le PC du propriétaire. Reconnaissance WhatsApp Bureau et plein écran distant non garantis.

## Aperçu Windows et installation (24 décembre)
- [x] Commandes hors du cadre, portrait/paysage vérifiés à 1473×768, 1280×820 et 920×620 sous Tk/Xvfb.
- [x] Choix pleine largeur, navigation adaptée et vraie erreur de caméra journalisée ; tests de fenêtre et 8 tests caméra passés.
- [x] Vérifications de fichiers et des deux noms après installation, remplacement au redémarrage et lancement bloqué en cas d’échec ajoutés ; vérification Windows exigée dans GitHub avant release.
- [ ] Exécution du contrôle d’installation Windows : attend compilation GitHub ; non exécutable sous Linux.
- [ ] Livraison Windows et affichage réel : attend compilation GitHub et PC du propriétaire.

## Fluidité et naturel du Swap Live (24 décembre)
- [x] Avatar plus fluide et détails d’origine (cheveux, peau) : alléger la préparation des images sur le PC (8 à 10 img/s relevées sur l'enregistrement du propriétaire), adoucissement désactivé par défaut, consigne de fidélité.
- [x] 30 img/s écarté : la caméra Weechat ignore ce réglage (vérifié dans le code du pilote).
- [ ] Vérification dans un vrai appel : attend la publication du site, le nouvel installateur Windows et le PC du propriétaire.

## Validation des relances caméra (24 décembre, 18 h 49 UTC)
- [x] Modèles et deuxième vidéo validés par le propriétaire.
- [x] Préparation dans Paiements Fondateur : dossiers uniques, exclusion des achats/licences/comptes non confirmés ou suspendus, aperçus personnels FR/EN sans envoi ni transfert.
- [x] Envoi depuis Paiements Fondateur : suivi par étape sans doublon, désinscription en un clic, adresse de JK Software Services LLC, essai vers soi-même.
- [ ] Premier envoi réel : attend la publication du site puis le clic du propriétaire.
- [ ] Deux rappels automatiques après le premier envoi : choix confirmé, attend un service de déclenchement différé connecté ; connexion Inngest non effectuée. Aucun rappel automatique actif.
- [x] Accord promotionnel confirmé par le propriétaire ; domaine mail.weechat.online vérifié dans Joel’s Resend, aucune donnée transférée.
- [x] 16 tests ciblés réussis ; contrôle navigateur de l’accès anonyme et compilation réussis ; revue indépendante sans défaut majeur.
- [ ] Vérification visuelle dans un vrai compte fondateur : session de test non disponible pour le Supabase externe.

## Offre de fin d’année (24 décembre)
- [x] Préparer le message FR/EN, bonus ajouté manuellement après activation payante avant le 31 décembre ; liens essentiels et désinscription.
- [x] Ajouter aperçu, test vers soi-même et envoi manuel unique aux inscrits éligibles depuis Paiements Fondateur.
- [x] Vérifier règles, modèles et parcours d’envoi en tests automatisés, modèles FR/EN à 390 et 1280 px et accès anonyme ; aucun point attribué automatiquement.
- [ ] Envoi réel aux inscrits : accord de tous confirmé ; attend la publication, puis le clic du propriétaire. Session fondateur réelle inaccessible aux contrôles, aucun e-mail envoyé pendant les tests.

## Adresses invalides et nouvelles créations (25 décembre)
- [x] Envoi (offre et relances) : une adresse incomplète ou refusée par Resend est ignorée et nommée, sans arrêter l'envoi ; inscription par e-mail refusant une adresse sans fin ; tests passés.
- [ ] Publier puis reprendre l'envoi de l'offre : attend le propriétaire ; limite Resend de 100 par jour si le compte est gratuit.
- [x] Faisabilité photo parlante / objet tenu / voix : documentation Vidu lue ; un essai réel de photo parlante (5 s, 720p, 55 crédits).
- [x] Photo parlante : essai et tarif validés (25 points/s), intégration dans Transformation vidéo.
- [ ] Ensuite : photo avec objet, puis audio à partir d'un texte et voix clonée (essais réels à faire).

## Photo parlante validée (25 décembre)
- [x] Essai validé par le propriétaire et hébergé ; formulaire préparé dans Transformation vidéo.
- [x] Génération branchée à 25 points/s, 1 à 16 s, portefeuille Points, consentement explicite, résultat propriétaire et remboursements à référence unique.
- [x] 19 tests réussis : prix, consentement, imports, requête de génération, résultats réservés au propriétaire, remboursements et transformation existante ; revue indépendante sans défaut majeur.
- [ ] Essai complet depuis un compte connecté après publication : attend le propriétaire, aucune session disponible pour le Supabase externe. Aucun nouvel essai payant lancé.

## Voix personnelle et essai Message Vocal (26 décembre)
- [x] Photo parlante sur la vidéo parlante Vidu (photo + voix importée ou texte)
- [x] Bouton d’écoute sur chaque voix de Message Vocal
- [x] Essai gratuit de 5 secondes de Message Vocal, annoncé avant achat
- [ ] Essai réel de la photo parlante par le propriétaire après publication (il a refusé un essai de ma part)
- [x] Supprimer la minute audio offerte (décision du propriétaire) ; les 5 secondes de Message Vocal sont le seul essai audio

## Voix & Traduction (26 décembre)
- [x] Écran gauche : deux langues, voix naturelles écoutables et import personnel
- [x] Fil bidirectionnel temporaire à côté de l’avatar, consentement conservé, réponses aussi par-dessus l’appel
- [x] Tests du flux et de la fenêtre à 920 / 1280 / 1440 px sous écran simulé, sans appel payant
- [ ] Livraison et essai physique (écoute des voix, vrai appel) : attend publication, compilation Windows et PC du propriétaire

## Lisibilité des échanges Voix & Traduction (27 décembre)
- [x] Noms personnalisés temporaires, profils à initiales et messages décalés
- [x] Plus d’espace de traduction et retour du bouton correct après l’appel
- [x] Tests locaux et contrôle visuel de trois tailles de fenêtre, sans appel payant
- [ ] Essai physique sur Windows : attend livraison du logiciel et PC du propriétaire

## Grand aperçu Windows (27 décembre)
- [x] Bibliothèque horizontale dépliante sous l’avatar, vraie webcam 16:9 et commandes sans chevauchement
- [x] Tests et captures des deux Swap Live à 920 / 1280 / 1440 px, défilement et quatre catalogues, sans appel fournisseur
- [ ] Livraison et véritable appel : attend publication, installateur Windows et PC du propriétaire

## Licence à 5 999 FCFA (28 décembre)
- [x] Prix 5 999 FCFA partout (site, Mobile Money, carte Whop, logiciel Windows), anciens paiements ouverts à 10 000 toujours livrés
- [x] 3 minutes de Swap Live offertes ; 10 minutes conservées jusqu'au 31 décembre pour les destinataires de l'e-mail (confirmé)
- [x] Numéro WhatsApp facultatif (après inscription, avant achat, réglages) et visible dans l'espace fondateur
- [ ] Publicité « à partir de 5 999 FCFA » : mise de côté à la demande du propriétaire (28 décembre)
- [ ] Publier (avant le 29 décembre pour la règle des 10 minutes), vérifier la version Windows et un vrai paiement à 5 999 FCFA : attend le propriétaire

## Motion Transfer (29 décembre)
- [x] Page SaaS ouverte à tous les membres (confirmé le 30 décembre), quatre modes, imports et correspondances, coût en points avant génération
- [x] Suivi durable propriétaire, débit vérifié et remboursement unique : tests automatisés, droits réels en base et revue indépendante sans défaut majeur
- [x] Viggle branché directement avec VIGGLE_API_KEY enregistrée dans le projet, sans connecteur d'espace
- [x] 534 tests passent, dont 21 Motion Transfer ; écran et quatre prix vérifiés dans le navigateur à 375 / 502 / 768 / 1280 px avec réponses isolées, menu téléphone testé
- [ ] Parcours réel connecté et rendu Viggle : session externe inaccessible aux contrôles ; attend la connexion, la publication et l’essai du propriétaire
- [ ] Essai fournisseur réel : le propriétaire le fera lui-même (aucun essai payant autorisé)
- [ ] Adaptation Windows : plus tard, à la demande du propriétaire

## Connexions nouvel espace (30 décembre)
- [x] Viggle : appel direct avec clé du projet ; ne dépend plus d'une connexion d'espace
- [x] Resend : connexion existante reliée au projet le 31 décembre ; domaine mail.weechat.online vérifié et envoi activé chez Resend, sans e-mail envoyé

## Branchement direct et e-mails (31 décembre)
- [x] Mentions du fournisseur retirées des textes Motion Transfer FR/EN ; consentement au transfert externe conservé
- [x] Viggle : accès direct réel au solde HTTP 200 avec la clé du projet ; 23 tests Motion Transfer réussis, aucun rendu payant lancé
- [x] send.weechat.online actif : envoi existant compatible, modèles et accueil vérifiés par 21 tests ; aucun e-mail réel envoyé
- [ ] Publication et premier rendu réel : attend le propriétaire
