# CAISSE PRO — Cahier des charges fonctionnel et technique

**Version :** 1.0  
**Type :** Projet de fin de cours — PWA de caisse de boutique  
**Contexte :** Boutique de quartier à Pointe-Noire, République du Congo  
**Devise :** FCFA (XAF)

---

## 1. Objectif du projet

Réaliser une application de caisse installable sur téléphone, simple à utiliser par un vendeur de boutique. Elle remplace le cahier de ventes : le vendeur recherche un produit, l'ajoute au panier, encaisse en espèces ou par Mobile Money, puis le stock est automatiquement mis à jour.

L'application doit rester utilisable sans connexion Internet. Les données sont conservées localement dans le navigateur de l'appareil.

Le projet doit être simple, compréhensible et maintenable. Il ne faut pas introduire de framework ou de dépendance lourde.

## 2. Périmètre et décisions retenues

- Pas de connexion ni de compte utilisateur : l'application s'ouvre directement sur la caisse.
- Un nom de vendeur peut être demandé ou choisi dans les paramètres de démonstration pour renseigner le champ `vendeur` d'une vente. Cela ne constitue pas une authentification.
- Les prix du catalogue sont des prix **HT**.
- Pour cette version pédagogique, appliquer un taux unique de **TVA de 18 %** à tous les produits, conformément à la demande du porteur du projet. Ne pas implémenter les taux réduits, exonérations ou centimes additionnels par catégorie.
- Les prix d'achat manquants dans le sujet seront complétés par des valeurs fictives clairement identifiées comme données de démonstration. Elles servent au calcul de la marge brute.
- Le ticket de caisse est affichable et imprimable. Il contient les informations détaillées listées plus bas.
- Les données d'exemple et le cas de test du sujet doivent être conservés. Le cas de test est adapté au taux de TVA de 18 % : pour 9 000 FCFA HT, TVA = 1 620 FCFA et TTC = 10 620 FCFA.
- Les fonctions supplémentaires éventuelles doivent rester secondaires et ne jamais remplacer, supprimer ou contredire une exigence obligatoire.

## 3. Stack technique imposée

Utiliser uniquement :
- **HTML5** pour la structure ;
- **CSS3** dans un fichier séparé `css/style.css` ;
- **JavaScript natif (Vanilla JS)** pour toute la logique ;
- **JSON** pour les données initiales ;
- **IndexedDB** pour la base locale persistante ;
- **Service Worker** pour le cache et le mode hors ligne ;
- **Web App Manifest** pour l'installation PWA ;
- **Node.js avec `node:test`** uniquement pour exécuter les tests automatisés.

Ne pas utiliser React, Vue, Angular, Svelte, Bootstrap, Tailwind, jQuery, TypeScript, ni backend distant. Éviter les bibliothèques externes. L'application doit fonctionner avec des fichiers statiques servis en HTTP local ou HTTPS (pas en ouvrant simplement `index.html` avec `file://`, car Service Worker et IndexedDB nécessitent un contexte adapté).

### 3.1 Persistance

IndexedDB est la source de vérité. `data/donnees.json` sert uniquement à initialiser la base lors de la première installation ou à réinitialiser explicitement les données de démonstration. Ne pas recharger les données JSON à chaque démarrage, car cela écraserait les ventes et stocks modifiés.

Créer une base `caisseProDB` avec les magasins correspondant au modèle de données. Utiliser des transactions IndexedDB pour garantir l'atomicité de l'encaissement.

## 4. Modèle de données obligatoire

Respecter les quatre entités du sujet et tous les champs indiqués. Des champs techniques supplémentaires sont autorisés s'ils sont utiles, documentés et ne modifient pas le sens du modèle.

### 4.1 `produits`
- `id` : code produit, clé primaire (ex. `A01`)
- `nom`
- `categorie`
- `prixVente` : prix unitaire HT
- `prixAchat` : coût unitaire d'achat
- `stock`
- `seuilAlerte`

### 4.2 `ventes`
- `id` : identifiant auto-généré
- `dateHeure`
- `modePaiement` : `especes` ou `mobile_money`
- `totalHT`
- `tva`
- `totalTTC`
- `vendeur`
- Champs techniques facultatifs : statut (`validee` ou `avoir`), référence de la vente d'origine pour un avoir.

### 4.3 `lignes_vente`
- `id` : identifiant auto-généré
- `venteId`
- `produitId`
- `quantite`
- `prixUnitaire` : prix de vente HT appliqué au moment de la vente
- Ajouter `prixAchatUnitaire` si nécessaire pour figer le coût au moment de la vente et calculer une marge historique fiable.
- Créer un index sur `venteId` (`par_vente`) et, si utile, sur `produitId`.

### 4.4 `approvisionnements`
- `id` : identifiant auto-généré
- `produitId`
- `quantite`
- `prixAchat`
- `date`
- `fournisseur`

### 4.5 Relations et intégrité
- Une ligne de vente référence une vente et un produit existants.
- Un approvisionnement référence un produit existant.
- Les identifiants et index doivent être correctement définis dans IndexedDB.
- Ne jamais supprimer une vente validée pour simuler une annulation.

## 5. Données initiales obligatoires

Fournir ces six produits dans `data/donnees.json` :

| Code | Produit | Prix de vente HT (FCFA) | Stock initial | Seuil |
|---|---|---:|---:|---:|
| A01 | Pain 250 g | 200 | 40 | 10 |
| A02 | Sucre en morceaux 1 kg | 1 000 | 12 | 5 |
| A03 | Sardines (boîte) | 500 | 30 | 10 |
| A04 | Eau minérale 1,5 L | 500 | 24 | 12 |
| A05 | Savon de toilette | 400 | 18 | 6 |
| A06 | Lait concentré sucré | 750 | 9 | 6 |

Ajouter pour chaque produit une catégorie et un prix d'achat fictif raisonnable, clairement documentés comme valeurs de démonstration et non fournis par le sujet. Ne pas modifier les codes, noms, prix de vente, stocks initiaux ou seuils ci-dessus.

Le JSON peut aussi contenir un nom de boutique et un vendeur de démonstration, à condition de ne pas inventer de données présentées comme venant du sujet.

## 6. Fonctionnalités obligatoires

### 6.1 Catalogue
- Afficher les produits sous forme de cartes ou de lignes lisibles.
- Recherche instantanée par nom ou par code.
- Montrer le prix HT et le stock disponible.
- Signaler visuellement les produits en stock faible.
- Empêcher l'ajout au panier d'un produit indisponible ou dont le stock est nul.

### 6.2 Panier
- Ajouter un produit.
- Augmenter ou diminuer la quantité.
- Saisir directement une quantité.
- Supprimer une ligne.
- Afficher en temps réel le sous-total HT, la TVA et le total TTC.
- Vérifier la disponibilité du stock avant validation.
- Le panier ne doit pas modifier le stock tant que la vente n'est pas encaissée.

### 6.3 Encaissement
- Modes de paiement : espèces et Mobile Money.
- Avant validation, revérifier le stock réel dans la transaction.
- Créer l'enregistrement `ventes` et toutes ses `lignes_vente`.
- Décrémenter le stock des produits concernés.
- Effectuer ces opérations dans **une seule transaction IndexedDB** couvrant les magasins nécessaires.
- Si une opération échoue, aucune vente partielle ne doit être conservée et aucun stock ne doit être partiellement diminué.
- Après succès, vider le panier et proposer l'affichage du ticket.

### 6.4 Ticket de caisse
Ticket affichable dans l'application et imprimable via `window.print()` avec une mise en page d'impression dédiée.
Contenu minimal :
- nom de la boutique ;
- numéro de vente ;
- date et heure ;
- vendeur ;
- mode de paiement ;
- désignation des articles ;
- quantité, prix unitaire HT et montant par ligne ;
- total HT ;
- TVA à 18 % ;
- total TTC ;
- message de remerciement facultatif.

### 6.5 Approvisionnement
- Choisir un produit existant.
- Saisir quantité reçue, prix d'achat et fournisseur.
- Enregistrer un approvisionnement.
- Augmenter le stock du produit dans une transaction cohérente.
- Afficher l'historique des approvisionnements.
- Les champs obligatoires doivent être validés ; quantité strictement positive.

### 6.6 Alertes de stock
- Alerter lorsque `stock <= seuilAlerte`.
- Distinguer clairement stock faible et rupture (stock égal à zéro).
- Mettre à jour les alertes après une vente ou un approvisionnement.

### 6.7 Statistiques
Afficher au minimum :
- chiffre d'affaires du jour ;
- chiffre d'affaires de la semaine ;
- produits les plus vendus ;
- marge brute.

Définitions :
- Le chiffre d'affaires est calculé à partir des ventes validées, en excluant les avoirs ou en les déduisant correctement.
- Les quantités et montants d'un avoir doivent réduire les ventes nettes.
- Marge brute = chiffre d'affaires HT net moins coût d'achat des quantités vendues nettes.
- Utiliser le prix d'achat figé dans les lignes de vente pour éviter que les changements ultérieurs du prix d'achat modifient les anciennes marges.
- Les périodes doivent être clairement définies et cohérentes (jour calendaire local ; semaine du lundi au dimanche).

### 6.8 Annulation par vente d'avoir
Une vente validée ne peut pas être modifiée ni supprimée.
Pour l'annuler, créer une vente d'avoir liée à la vente d'origine, avec les quantités négatives correspondantes.
- L'avoir doit rétablir le stock des produits concernés.
- Les lignes d'avoir portent des quantités négatives.
- Le total HT, la TVA et le TTC de l'avoir sont négatifs.
- Empêcher une annulation répétée qui dépasserait les quantités initialement vendues.
- Conserver la vente initiale et l'avoir dans l'historique.

## 7. Règles de gestion et calculs

1. Une vente est refusée si la quantité demandée dépasse le stock disponible.
2. Les prix du catalogue sont HT.
3. Taux TVA pédagogique retenu : **18 %**.
4. `TVA = arrondi(TotalHT × 0,18)` au franc près.
5. `TotalTTC = TotalHT + TVA`.
6. Arrondir le total TTC au franc près. Pour éviter les écarts, calculer la TVA sur le total HT du panier, puis ajouter cette TVA au total HT.
7. Une vente validée ne se modifie pas : annulation par une vente d'avoir à quantités négatives.
8. Les calculs monétaires doivent être faits en nombres entiers de FCFA lorsque possible, ou avec une stratégie d'arrondi explicite. Éviter les erreurs flottantes visibles.
9. Les quantités vendues doivent être strictement positives ; seules les lignes d'avoir utilisent des quantités négatives.
10. Aucun stock ne peut devenir négatif.

### Attention sur la fiscalité
Le taux général de TVA de 18 % est confirmé par le Journal officiel de la République du Congo (article 22). La fiscalité réelle peut aussi comporter des taux réduits, exonérations et centimes additionnels selon le produit et le régime. Le présent exercice applique volontairement un taux unique de 18 % à tous les articles pour respecter la consigne pédagogique du projet. Ne pas présenter cette simplification comme un moteur fiscal complet.

## 8. Cas de test imposé — résultat attendu adapté à 18 %

Scénario :
- 10 pains A01 ;
- 2 unités de sucre A02 ;
- 4 sardines A03 ;
- 6 eaux A04.

Calcul :
- Pain : 10 × 200 = 2 000 FCFA HT
- Sucre : 2 × 1 000 = 2 000 FCFA HT
- Sardines : 4 × 500 = 2 000 FCFA HT
- Eau : 6 × 500 = 3 000 FCFA HT
- **Total HT : 9 000 FCFA**
- **TVA 18 % : 1 620 FCFA**
- **Total TTC : 10 620 FCFA**

Stock après la vente :
- A01 : 30
- A02 : 10
- A03 : 26
- A04 : 18

Aucune alerte ne doit apparaître pour ces quatre produits après cette vente, car chacun reste au-dessus de son seuil (A04 : 18 > 12).

Deuxième test :
- Demander 10 unités de A06 (lait concentré).
- Résultat : vente refusée, car le stock disponible est de 9.
- Le stock de A06 doit rester à 9 et aucune vente ne doit être créée.

Les résultats d'origine du document (TVA 1 733 et TTC 10 733) correspondent à 19,25 %. Pour ce projet configuré à 18 %, les résultats attendus sont donc 1 620 et 10 620. Ne pas conserver les anciens montants dans l'interface de test.

## 9. Interface et identité visuelle

Créer une interface professionnelle, moderne, épurée, avec une finition premium. La palette demandée doit être conservée.

| Rôle | Couleur |
|---|---|
| Principal / Header | `#0F2A44` |
| Accent / Total / Bouton Payer | `#C9A86A` |
| Fond de l'application | `#F8F7F4` |
| Cartes / Produits | `#FFFFFF` |
| Texte principal | `#1A1A1A` |
| Texte secondaire | `#6B7280` |
| Succès / Paiement validé | `#16A34A` |
| Erreur / Annuler / Remboursement | `#DC2626` |
| Alerte / Stock faible | `#F59E0B` |
| Bordures | `#E5E7EB` |

### Mode sombre
Ajouter un vrai mode sombre activable depuis l'interface, avec des couleurs adaptées et un contraste lisible. Le mode clair doit utiliser strictement la palette ci-dessus. Le mode sombre peut utiliser des équivalents plus sombres, tout en conservant le bleu marine et le doré comme identité visuelle.

### Principes UI
- Priorité à l'utilisation sur téléphone, puisque le contexte est une caisse mobile.
- Interface responsive pour téléphone, tablette et ordinateur.
- Navigation simple : Caisse, Produits, Approvisionnements, Historique, Statistiques.
- Panier et total toujours faciles à retrouver.
- Boutons suffisamment grands pour une utilisation tactile.
- Hiérarchie visuelle claire, espaces réguliers, bordures discrètes, ombres légères.
- Éviter les dégradés excessifs, les animations inutiles, les effets néon et les interfaces surchargées.
- Utiliser une police système moderne ; ne pas dépendre d'une police distante.
- Toutes les règles CSS doivent être dans `css/style.css`, jamais dans des attributs `style` ou dans un bloc `<style>` du HTML.

## 10. Exigences PWA communes obligatoires

### 10.1 Manifest
Créer `manifest.json` avec :
- nom et nom court ;
- icônes 192 × 192 et 512 × 512 ;
- au moins une icône maskable ;
- `display: "standalone"` ;
- couleurs de thème et d'arrière-plan cohérentes avec l'identité visuelle.

### 10.2 Service Worker
Créer `service-worker.js` qui :
- pré-met en cache les fichiers essentiels de l'application ;
- permet le chargement hors ligne après une première visite en ligne ;
- applique une stratégie de cache adaptée aux ressources statiques ;
- prévoit une page ou un état hors ligne clair ;
- gère les mises à jour et l'activation d'une nouvelle version sans casser les données IndexedDB.

### 10.3 Base et migration
- IndexedDB est obligatoire.
- Démontrer au moins une migration de schéma de version 1 vers version 2.
- Documenter ce qui change entre les versions.
- La migration ne doit pas effacer les données existantes.

### 10.4 Sauvegarde et restauration
Permettre l'export de **toutes** les données de la base en JSON.
Permettre l'import d'une sauvegarde JSON avec validation de structure et confirmation avant remplacement ou fusion.
Ne jamais écraser silencieusement les données existantes.
Afficher un message de succès ou d'erreur.

### 10.5 Sécurité
- Ne jamais injecter des données utilisateur dans `innerHTML` sans échappement sûr.
- Préférer `textContent` et `createElement`.
- Valider toutes les entrées utilisateur.
- Utiliser des transactions IndexedDB pour les opérations critiques.
- Si SQL est utilisé à titre accessoire, toutes les requêtes doivent être paramétrées ; toutefois, le choix recommandé ici est IndexedDB, sans SQL.

### 10.6 Tests
Utiliser `node:test` pour tester les fonctions métier indépendantes du DOM :
- calcul HT/TVA/TTC ;
- refus de vente en cas de stock insuffisant ;
- calcul du stock après vente ;
- détection de stock faible ;
- calcul de marge brute ;
- création d'un avoir et prévention d'une annulation excessive.

Les tests doivent être réellement exécutables et documentés dans le README. Ne pas prétendre qu'ils passent s'ils n'ont pas été exécutés.

### 10.7 Hébergement
Préparer le projet pour un déploiement GitHub Pages en HTTPS. Documenter les étapes de publication et le chemin de base éventuel du dépôt.

## 11. Architecture de fichiers demandée

Garder une architecture simple, sans multiplier inutilement les fichiers :

```text
CAISSE-PRO/
├── index.html
├── manifest.json
├── service-worker.js
├── README.md
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── db.js
│   ├── produits.js
│   ├── panier.js
│   ├── ventes.js
│   ├── approvisionnements.js
│   ├── statistiques.js
│   └── utils.js
├── data/
│   └── donnees.json
├── tests/
│   └── ventes.test.js
└── icons/
    ├── icon-192.png
    ├── icon-512.png
    └── icon-maskable.png
```

Claude peut ajouter un fichier JavaScript ou un fichier de configuration uniquement si c'est réellement nécessaire, et doit expliquer son rôle dans le README. Pas de build complexe ni de dossier `node_modules` dans le ZIP final.

## 12. Livrables attendus

1. Application complète et fonctionnelle.
2. Toutes les fonctionnalités obligatoires.
3. Données JSON d'exemple.
4. PWA installable et utilisable hors ligne après chargement initial.
5. Migration IndexedDB version 1 → version 2 démontrable.
6. Export et import complets des données.
7. Tests automatisés des règles de gestion.
8. README avec installation locale, lancement, tests et déploiement GitHub Pages.
9. ZIP final contenant le projet avec l'arborescence propre.
10. Captures d'écran facultatives, uniquement si elles peuvent être produites sans ralentir ou compromettre les fonctionnalités.

## 13. Priorités de réalisation

Ordre recommandé :
1. Base IndexedDB et chargement initial des données.
2. Catalogue et recherche.
3. Panier et calculs.
4. Encaissement atomique et mise à jour du stock.
5. Ticket imprimable.
6. Approvisionnements et alertes.
7. Historique, avoirs et statistiques.
8. Sauvegarde/restauration.
9. PWA, hors ligne et migration.
10. Mode sombre, finitions UI et tests.

La priorité absolue est une application fonctionnelle et conforme. Ne pas sacrifier les règles de gestion ou les exigences PWA au profit du design.
