# GRAAD Santé · Fiches mémo

[Ouvrir l’éditeur](https://boisdrobin.github.io/graad-generateur-fiche-memo/) · [Guide utilisateur](https://boisdrobin.github.io/graad-generateur-fiche-memo/application/guide.html)

Outil statique de composition de fiches A4 pour GRAAD Santé. Choisissez un modèle ou une fiche vierge, modifiez les six rubriques et contrôlez l’aperçu. **Exporter** donne le PDF 150 ppp. La flèche propose le PDF ou le PNG 300 ppp et un ZIP. Les PDF sont matriciels.

## Poste de travail

Chrome ou Edge récent sur ordinateur avec Georgia Bold installée et autorisée. En l’absence de cette police le rendu et l’export sont suspendus. Le navigateur doit avoir accès à IndexedDB. Les calculs utilisent des grilles archivées de 2026 à titre indicatif. Vérifiez les mentions et montants avant diffusion.

## Confidentialité et transfert

La bibliothèque reste dans le profil du navigateur pour l’origine du site. Évitez les fenêtres privées. L’application n’envoie ni les fiches ni les imports au serveur. L’hébergeur reçoit les requêtes de consultation des fichiers publics. Les autres pages du même domaine peuvent partager la même origine. Réservez ce domaine à du code de confiance et n’utilisez pas de données de patients.

Pour changer de poste ou passer d’une autre édition à cette version, ouvrez **Bibliothèque → Tout sauvegarder** dans l’édition de départ, puis **Bibliothèque → Restaurer** dans la nouvelle. Choisissez le fichier `.graad.json` et contrôlez les fiches. Chaque restauration ajoute des copies. Conservez des sauvegardes régulières dans un lieu sûr. Elles contiennent les photos en clair. L’effacement des données du site peut supprimer la bibliothèque.

## Ressources

- La charte, les illustrations et les modèles sont fournis pour cette application. Leur publication ne vaut pas licence générale de réutilisation.
- Les logos des financeurs ne sont pas distribués. Le menu **… → Logo ODPC** permet d’utiliser le PNG de placement autorisé sur le poste. Pour le FIF PL, consulter les [consignes de communication](https://fifpl.fr/organismes-de-formation/foire-aux-questions-faq/).
- Montserrat 7.200 est fournie avec la [licence SIL OFL 1.1](assets/fonts/montserrat-7.200/OFL.txt). Les mentions et la licence MIT des [motifs de césure français](moteur/dictionnaire/hyph-fr.tex) sont conservées. Aucune police Georgia n’est distribuée.

## Maintenance

Le dépôt contient la distribution statique issue du projet de travail séparé. La page d’entrée est `index.html`. Les modules ES, polices, images, modèles, aides et exemples sont servis sous le chemin du projet. Les téléchargements et le rendu Canvas sont réalisés sur l’appareil.

Générer la distribution depuis le projet de travail, vérifier la liste autorisée, la confidentialité et les rendus avant publication. Publier sur `main` à la racine avec `.nojekyll`. Ne jamais déposer d’archives de travail, de fichiers de création ou de données d’utilisateur dans ce dépôt public.
