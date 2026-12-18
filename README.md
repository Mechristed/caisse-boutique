# PonteCaisse — Application PWA de caisse de boutique

Application de caisse installable et utilisable **hors ligne**, conçue pour une boutique de quartier à **Pointe-Noire (République du Congo)**, en **FCFA (XAF)**.

> **Fiscalité appliquée :** les prix du catalogue sont **HT**. Par rapport à la fiche d’exercice initiale qui mentionnait 19,25 % (Cameroun), l’application applique la règle demandée pour Pointe-Noire :
> - **TVA : 18 %** du Total HT (`arrondi(HT × 0,18)`)
> - **Centime additionnel : 5 %** de la TVA (`arrondi(TVA × 0,05)`, soit 0,9 % du HT → **18,9 % effectif**)
> - **Total TTC = Total HT + TVA + Centime additionnel** (arrondi au franc près).

---

## 1. Fonctionnalités de base (conformes à l’exercice)

- **Catalogue produits & recherche** : affichage des articles avec code, nom, prix HT, stock disponible et filtre par catégorie. Recherche instantanée par code (`A01`) ou par nom. Les articles en rupture ne peuvent pas être ajoutés au panier.
- **Panier en temps réel** : ajout, incrémentation/décrémentation, saisie directe de quantité, suppression de ligne, calcul instantané du **HT**, de la **TVA 18 %**, du **centime additionnel 5 %** et du **TTC**.
- **Encaissement atomique (IndexedDB)** : paiement en **Espèces** ou **Mobile Money**. La vente, ses lignes (`lignes_vente`) et la baisse de stock sont exécutées dans **une seule transaction IndexedDB** avec recontrôle du stock réel (aucune vente partielle en cas d’erreur).
- **Ticket de caisse imprimable** : affichage détaillé et impression dédiée (`window.print()`) avec nom de boutique, numéro de vente, date/heure, vendeur, mode de paiement, articles, HT, TVA, centime additionnel et TTC.
- **Entrées de stock & alertes** : enregistrement des entrées de stock (onglet **Entrées** / **Entrées de stock** : produit, quantité > 0, prix d’achat, fournisseur), historique complet et alertes visuelles distinguant **stock faible** (`stock ≤ seuilAlerte`) et **rupture** (`stock = 0`).
- **Ventes immuables & avoirs négatifs** : une vente validée ne se modifie ni ne se supprime. Son annulation (totale ou partielle) génère un **avoir** à quantités et montants négatifs qui restaure le stock et bloque toute annulation excessive.
- **Statistiques nettes** : chiffre d’affaires du jour et de la semaine (lundi–dimanche), produits les plus vendus et **marge brute nette** calculée à partir du coût d’achat figé dans chaque ligne de vente.
- **Modèle de données local (`caisseProDB` v2)** : magasins `produits`, `ventes`, `lignes_vente` (index `par_vente` et `par_produit`), `approvisionnements` et `parametres`, avec migration **v1 → v2** sans perte de données et chargement unique de `public/data/donnees.json`.
- **Mode hors ligne & PWA** : Web App Manifest, icônes (`192×192`, `512×512`, `maskable`, `apple-touch-icon`), Service Worker (qui ne supprime jamais IndexedDB), indicateur hors ligne et bouton d’installation (Android/PC + guide iOS).
- **Sauvegarde & restauration JSON** : export complet de toute la base et import validé avec confirmation avant remplacement, plus réinitialisation des données de démonstration.

### Données initiales (6 produits)

| Code | Produit | Prix HT (FCFA) | Stock initial | Seuil d’alerte |
|---|---|---:|---:|---:|
| A01 | Pain 250 g | 200 | 40 | 10 |
| A02 | Sucre en morceaux 1 kg | 1 000 | 12 | 5 |
| A03 | Sardines (boîte) | 500 | 30 | 10 |
| A04 | Eau minérale 1,5 L | 500 | 24 | 12 |
| A05 | Savon de toilette | 400 | 18 | 6 |
| A06 | Lait concentré sucré | 750 | 9 | 6 |

*(Les prix d’achat et catégories servent de valeurs de démonstration pour le calcul de la marge brute.)*

---

## 2. Fonctionnalités ajoutées (améliorations PonteCaisse)

### Identité visuelle, accueil & ergonomie
- **Écran d’accueil pleine page** : page d’ouverture *« Bienvenue sur PonteCaisse »* avec bouton **Ouvrir la caisse**, affichée au démarrage de session (désactivable en accès direct via `?autostart=1` et rouvrable depuis le menu **☰**).
- **Logo personnalisé PonteCaisse** : emblème de caisse enregistreuse dorée sur fond bleu marine intégré sur l’écran d’accueil, l’écran de chargement, l’en-tête et le menu latéral.
- **Design & typographie améliorés** : palette bleu marine (`#0F2A44`) et doré (`#C9A86A`), polices **Plus Jakarta Sans**, **DM Sans** et **IBM Plex Mono**, ombres douces, transitions fluides, papier reçu réaliste et **mode sombre / clair** mémorisé dans les paramètres.
- **Interface adaptative mobile, tablette & PC** : barre d’onglets supérieure dans l’en-tête dès `768px` (tablette et ordinateur), barre basse sur téléphone (`< 768px`), en-tête protégé contre le débordement (nom de vendeur tronqué et bouton clair/sombre toujours visible).

### Navigation mobile & tableau de bord
- **Menu latéral (☰)** : accessible en haut à gauche, avec aperçu du **tableau de bord du jour** (CA TTC, nombre de ventes, alertes de stock), description de chaque rubrique, raccourci vers la **Clôture du jour (Rapport Z)**, retour à l’**Écran d’accueil**, bascule thème clair/sombre et bouton d’installation.
- **Navigation par balayage tactile (swipe)** : sur téléphone/tablette, glisser le doigt à gauche ou à droite passe directement d’un onglet à l’autre (`Caisse` ↔ `Produits` ↔ `Entrées` ↔ `Historique` ↔ `Stats`), sans gêner les champs de saisie ni les tableaux.
- **Message de présentation compact dans Caisse** : encart discret en haut de l’écran de vente (fermable définitivement dans `localStorage`).
- **Onglet renommé « Entrées » (`Entrées de stock`)** : libellé plus clair et immédiatement compréhensible pour le réapprovisionnement fournisseur.

### Vente, encaissement & justificatifs
- **Gestion de plusieurs vendeurs** : 3 vendeurs par défaut (`Vendeur 1`, `Vendeur 2`, `Vendeur 3`), ajout/suppression dans **Stats → Paramètres** et sélecteur rapide du vendeur actif dans l’en-tête.
- **Calcul de la monnaie à rendre** : en mode **Espèces**, saisie du montant reçu (ou raccourcis `Exact`, `5k`, `10k`, `15k`, `20k`) avec calcul en direct de la monnaie ou du manque ; enregistré et imprimé sur le justificatif.
- **Référence Mobile Money (optionnelle)** : champ facultatif pour saisir le numéro ou l’ID de transaction (affiché sur le justificatif, dans l’historique, sur WhatsApp et dans l’export CSV).
- **Remise exceptionnelle (`%` ou `FCFA`)** : remise appliquée sur le panier avant calcul de la TVA 18 % et du centime additionnel 5 %, reportée sur le justificatif et prise en compte proportionnellement lors d’un avoir.
- **Justificatif Ticket / Reçu / Facture & WhatsApp** : choix du format avant impression, mise en page papier dédiée et partage direct formaté sur **WhatsApp**.
- **Téléphone & adresse de la boutique** : configurables dans **Stats → Paramètres** et repris automatiquement sur les justificatifs, la clôture et WhatsApp.

### Gestion de stock, historique & pilotage
- **Raccourci « Réapprovisionner »** : bouton direct sur les produits en stock faible ou rupture (dans **Caisse** et **Produits**) qui ouvre **Entrées** avec l’article déjà sélectionné.
- **Suppression de produit sécurisée** : action de suppression avec fenêtre de confirmation dans **Produits** (sans altérer les anciennes ventes).
- **Recherche & filtres dans l’historique** : recherche par numéro de ticket (`#1`), vendeur ou produit, filtre par période (Aujourd’hui / Cette semaine / Toutes dates) et par type (Ventes / Avoirs).
- **Clôture journalière (Rapport Z)** : synthèse complète par date (ventes, avoirs, HT, TVA, centime add., TTC, Espèces vs Mobile Money, marge brute, détail par vendeur), imprimable et partageable sur WhatsApp.
- **Export CSV comptable** : téléchargement de l’historique affiché au format CSV compatible Excel français (BOM UTF-8, séparateur `;`).
- **Graphique des 7 derniers jours & suivi de sauvegarde** : histogramme du CA TTC net sur 7 jours et affichage de la date de dernière sauvegarde JSON dans **Stats**.

---

## 3. Cas de test principal (TVA 18 % + centime additionnel 5 %)

Panier : `10 × A01` (2 000) + `2 × A02` (2 000) + `4 × A03` (2 000) + `6 × A04` (3 000)
- **Total HT :** `9 000 FCFA`
- **TVA (18 %) :** `1 620 FCFA`
- **Centime additionnel (5 % TVA) :** `81 FCFA`
- **Total TTC :** `10 701 FCFA`
- **Stocks après vente :** A01 = `30`, A02 = `10`, A03 = `26`, A04 = `18` (aucune alerte).
- **Refus de stock :** tenter de vendre `10 × A06` (stock disponible = `9`) est refusé ; le stock reste à `9` et aucune vente n’est créée.

---

## 4. Commandes utiles (en local)

```bash
# Installer les dépendances
npm install

# Lancer le serveur de développement (http://localhost:3000)
npm run dev

# Compiler la version de production
npm run build

# Exécuter les tests métier automatisés (13 tests)
npx --yes tsx --test src/lib/rules.test.ts
```

Les tests vérifient notamment : le calcul TVA 18 % + centime add. 5 %, le refus sur stock insuffisant, les arrondis, les alertes de stock, les avoirs négatifs et le blocage d’annulation excessive, la marge brute à coût figé, la remise, la monnaie à rendre, la clôture journalière, le texte WhatsApp, l’export CSV, la validation de sauvegarde JSON et l’agrégation sur 7 jours.
