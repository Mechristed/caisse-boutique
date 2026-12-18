# PROMPT CLAUDE — Développement complet de CAISSE PRO

Tu es un développeur JavaScript expérimenté. Tu dois réaliser le projet complet décrit dans le fichier `CAHIER_DES_CHARGES.md` fourni avec ce prompt.

## 1. Règle absolue : lire et respecter le cahier des charges

1. Commence par lire intégralement `CAHIER_DES_CHARGES.md`.
2. Il constitue la référence fonctionnelle et technique du projet.
3. Respecte les modèles de données, les champs, les données initiales, les fonctionnalités obligatoires, les règles de gestion, le contexte, le cas de test, les exigences PWA et l'arborescence.
4. Ne supprime, ne simplifie et ne remplace aucune exigence obligatoire.
5. Les ajouts personnels ne sont permis que s'ils restent simples et ne contredisent jamais le cahier des charges.
6. En cas de doute, privilégie la conformité au cahier des charges et documente brièvement ton choix.

Ne commence pas par me poser une longue série de questions. Les décisions fonctionnelles sont déjà définies dans le cahier des charges.

## 2. Objectif de la session

Construis l'application entière en une seule session, dans le répertoire de travail disponible. Ne te contente pas de produire une maquette ou quelques extraits de code : crée réellement tous les fichiers nécessaires, relie les fonctionnalités et vérifie leur fonctionnement.

À la fin, crée un ZIP nommé `CAISSE-PRO.zip` qui contient le dossier complet `CAISSE-PRO/` et son arborescence propre. Le ZIP doit être prêt à être récupéré et ouvert par l'utilisateur.

## 3. Stack à respecter

Utilise seulement :
- HTML ;
- CSS dans `css/style.css` ;
- JavaScript natif, sans framework ;
- JSON pour les données initiales ;
- IndexedDB pour la persistance ;
- Service Worker et Manifest pour la PWA ;
- Node.js `node:test` pour les tests.

Pas de React, Vue, Angular, Svelte, Bootstrap, Tailwind, jQuery, TypeScript, backend, serveur de base de données ou dépendances lourdes. N'ajoute pas de système de connexion : le cahier des charges prévoit une ouverture directe de l'application.

Le projet doit être simple à comprendre pour un étudiant qui souhaite pouvoir relire et modifier le code. Privilégie des fonctions courtes, des noms explicites et des commentaires utiles, sans surcommenter.

## 4. Design : identité CAISSE PRO / LUXE

Le design doit être professionnel, moderne, épuré et soigné. Il ne doit pas ressembler à une vieille interface de gestion ni à un simple exercice scolaire.

Conserve exactement cette palette pour le mode clair :

- Principal / Header : `#0F2A44`
- Accent / Total / Bouton Payer : `#C9A86A`
- Fond de l'app : `#F8F7F4`
- Cartes / Produits : `#FFFFFF`
- Texte principal : `#1A1A1A`
- Texte secondaire : `#6B7280`
- Succès / Paiement validé : `#16A34A`
- Erreur / Annuler / Remboursement : `#DC2626`
- Alerte / Stock faible : `#F59E0B`
- Bordures : `#E5E7EB`

Ne remplace pas cette palette par une autre. Le bleu marine et le doré doivent donner une identité premium, mais l'ensemble doit rester sobre et lisible.

Crée également un vrai mode sombre, activable par un bouton visible. Adapte les surfaces, textes, bordures et états au fond sombre tout en gardant le bleu marine et le doré comme repères de marque.

Attentes visuelles :
- interface mobile-first, car l'application est destinée à une caisse utilisée sur téléphone ;
- responsive sur téléphone, tablette et ordinateur ;
- navigation simple et intuitive ;
- panier et total faciles à consulter ;
- boutons tactiles confortables ;
- cartes propres, espacements cohérents, typographie nette ;
- tableaux lisibles ;
- états vides, messages de validation et erreurs bien présentés ;
- animations discrètes seulement si elles apportent quelque chose ;
- pas de dégradés criards, pas d'effet néon, pas d'interface surchargée.

Toutes les règles CSS doivent être dans `css/style.css`. Aucun CSS inline, aucun bloc `<style>` dans le HTML.

## 5. Fonctionnalités à construire

Implémente intégralement chaque fonctionnalité listée dans le cahier des charges :
- catalogue avec recherche par code et nom ;
- panier complet avec quantités et calcul instantané ;
- encaissement espèces ou Mobile Money ;
- transaction atomique vente + lignes + diminution de stock ;
- ticket consultable et imprimable ;
- approvisionnement et historique ;
- alertes de stock faible et rupture ;
- statistiques du jour, de la semaine, produits les plus vendus et marge brute ;
- avoirs avec quantités négatives, restauration du stock et prévention des annulations excessives ;
- sauvegarde JSON complète et restauration validée ;
- PWA installable et fonctionnement hors ligne ;
- migration IndexedDB v1 vers v2 ;
- tests métier automatisés.

Les prix du catalogue sont HT. Applique le taux pédagogique unique de TVA de 18 % prévu dans le cahier des charges. Ne réintroduis pas le taux de 19,25 % du document initial.

Les prix d'achat fictifs doivent être identifiés comme données de démonstration. Ne modifie aucune donnée d'exemple explicitement fournie par le sujet.

## 6. Architecture

Respecte l'arborescence indiquée dans le cahier des charges. Tu peux ajouter un fichier seulement si c'est nécessaire ; explique alors son utilité dans le README.

N'empile pas toute l'application dans un unique fichier JavaScript. Sépare proprement les responsabilités :
- `db.js` : création, accès, transactions et migration IndexedDB ;
- `produits.js` : catalogue et recherche ;
- `panier.js` : état et calcul du panier ;
- `ventes.js` : encaissement, ticket et avoirs ;
- `approvisionnements.js` : entrées de stock ;
- `statistiques.js` : indicateurs et agrégations ;
- `utils.js` : formatage, dates et fonctions communes ;
- `app.js` : initialisation et événements de l'interface.

Ne duplique pas les règles métier dans plusieurs fichiers. Les calculs importants doivent être centralisés et testables.

## 7. Points techniques à ne pas rater

- IndexedDB doit conserver les données après fermeture et réouverture.
- Le JSON initial ne doit être importé qu'à la première initialisation, jamais à chaque lancement.
- L'encaissement doit utiliser une transaction IndexedDB couvrant les magasins concernés.
- Recontrôle le stock dans la transaction au moment de l'encaissement.
- En cas d'échec, ne laisse ni vente partielle ni stock partiellement modifié.
- Les ventes validées restent immuables ; leur annulation se fait par avoir.
- Les avoirs doivent rétablir le stock et être pris en compte dans les statistiques nettes.
- Les montants doivent être arrondis au franc près selon les règles du cahier des charges.
- N'utilise pas `innerHTML` avec des données utilisateur non échappées. Préfère `textContent` et `createElement`.
- Le Service Worker doit mettre en cache les ressources indispensables et ne doit jamais effacer IndexedDB lors d'une mise à jour.
- La sauvegarde doit couvrir tous les magasins IndexedDB.
- L'import d'une sauvegarde doit vérifier son format et demander confirmation avant de remplacer les données.
- Prévois une gestion d'erreur visible : base indisponible, import invalide, stock insuffisant, transaction échouée, etc.

## 8. Cas de test à vérifier impérativement

Avec les données initiales, ajouter au panier :
- 10 pains A01 ;
- 2 sucres A02 ;
- 4 sardines A03 ;
- 6 eaux A04.

Le résultat attendu avec TVA à 18 % :
- total HT : 9 000 FCFA ;
- TVA : 1 620 FCFA ;
- total TTC : 10 620 FCFA ;
- stock A01 : 30 ;
- stock A02 : 10 ;
- stock A03 : 26 ;
- stock A04 : 18 ;
- aucune alerte pour ces quatre produits après la vente.

Puis tenter de vendre 10 unités de A06 :
- vente refusée, car stock disponible = 9 ;
- stock A06 inchangé à 9 ;
- aucune vente créée pour cette tentative.

Exécute réellement les tests. Corrige les erreurs avant de terminer. Ne prétends jamais qu'un test a réussi si tu ne l'as pas exécuté.

## 9. Méthode de travail recommandée pour une session limitée

Travaille de façon autonome et efficace :
1. inspecte les fichiers fournis ;
2. établis une courte checklist interne des exigences ;
3. crée l'arborescence et les fichiers ;
4. développe la base et les règles métier ;
5. développe les écrans et les interactions ;
6. ajoute PWA, sauvegarde, migration et tests ;
7. exécute les tests et corrige les problèmes ;
8. vérifie le parcours principal dans l'application ;
9. rédige un README simple ;
10. crée et vérifie le ZIP final.

Ne perds pas la session à rédiger un long plan ou à expliquer ce que tu vas faire. Passe rapidement à la réalisation.

Si tu dois arbitrer par manque de temps, garde absolument toutes les fonctionnalités obligatoires et les règles de gestion. Réduis plutôt les détails décoratifs.

## 10. Résultat final exigé

À la fin :
- tous les fichiers du projet doivent être réellement créés ;
- l'arborescence doit être propre ;
- le README doit expliquer comment lancer le projet localement, exécuter les tests et déployer sur GitHub Pages ;
- le statut réel des tests doit être indiqué ;
- `CAISSE-PRO.zip` doit être créé et vérifié ;
- donne un résumé bref des fonctionnalités réalisées, des tests exécutés et des éventuelles limites restantes ;
- fournis le ZIP final comme livrable principal.

Commence maintenant par lire le cahier des charges, puis réalise le projet.
