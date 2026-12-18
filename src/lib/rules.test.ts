import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appliquerStockApresVente,
  calculerClotureJournaliere,
  calculerMonnaieRendue,
  calculerStatistiques,
  calculerTaxes,
  calculerTotauxPanier,
  calculerVentes7Jours,
  genererCsvVentes,
  genererTexteDocument,
  getNiveauStock,
  preparerAvoir,
  validerPanierStock,
  validerSauvegardeJSON,
} from './rules';
import type { LigneVente, Produit, Vente } from '../types/caisse';

const PRODUITS_INITIAUX: Produit[] = [
  { id: 'A01', nom: 'Pain 250 g', categorie: 'Alimentation', prixVente: 200, prixAchat: 140, stock: 40, seuilAlerte: 10 },
  { id: 'A02', nom: 'Sucre en morceaux 1 kg', categorie: 'Alimentation', prixVente: 1000, prixAchat: 780, stock: 12, seuilAlerte: 5 },
  { id: 'A03', nom: 'Sardines (boîte)', categorie: 'Conserves', prixVente: 500, prixAchat: 350, stock: 30, seuilAlerte: 10 },
  { id: 'A04', nom: 'Eau minérale 1,5 L', categorie: 'Boissons', prixVente: 500, prixAchat: 300, stock: 24, seuilAlerte: 12 },
  { id: 'A05', nom: 'Savon de toilette', categorie: 'Hygiène', prixVente: 400, prixAchat: 260, stock: 18, seuilAlerte: 6 },
  { id: 'A06', nom: 'Lait concentré sucré', categorie: 'Alimentation', prixVente: 750, prixAchat: 560, stock: 9, seuilAlerte: 6 },
];

test('Cas de test imposé : TVA 18 % + centime additionnel 5 % sur 9 000 FCFA HT', () => {
  const panier = [
    { produitId: 'A01', quantite: 10 }, // 2 000
    { produitId: 'A02', quantite: 2 },  // 2 000
    { produitId: 'A03', quantite: 4 },  // 2 000
    { produitId: 'A04', quantite: 6 },  // 3 000
  ];

  const totaux = calculerTotauxPanier(panier, PRODUITS_INITIAUX);
  assert.equal(totaux.totalHT, 9000);
  assert.equal(totaux.tva, 1620); // 9000 * 18%
  assert.equal(totaux.centimeAdditionnel, 81); // 1620 * 5%
  assert.equal(totaux.totalTaxes, 1701);
  assert.equal(totaux.totalTTC, 10701); // 9000 + 1620 + 81

  const nouveauxStocks = appliquerStockApresVente(PRODUITS_INITIAUX, panier);
  const byId = Object.fromEntries(nouveauxStocks.map((p) => [p.id, p]));
  assert.equal(byId.A01.stock, 30);
  assert.equal(byId.A02.stock, 10);
  assert.equal(byId.A03.stock, 26);
  assert.equal(byId.A04.stock, 18);

  // Aucune alerte après la vente pour ces 4 produits
  assert.equal(getNiveauStock(byId.A01), 'ok');
  assert.equal(getNiveauStock(byId.A02), 'ok');
  assert.equal(getNiveauStock(byId.A03), 'ok');
  assert.equal(getNiveauStock(byId.A04), 'ok');
});

test('Refus de vente si stock insuffisant (10 × A06 alors que stock = 9)', () => {
  const panierInvalide = [{ produitId: 'A06', quantite: 10 }];
  const validation = validerPanierStock(panierInvalide, PRODUITS_INITIAUX);
  assert.equal(validation.valide, false);
  assert.match(validation.erreur ?? '', /Stock insuffisant/);
  assert.throws(() => appliquerStockApresVente(PRODUITS_INITIAUX, panierInvalide));
});

test('Arrondi exact au franc près sur TVA et centime additionnel', () => {
  const t = calculerTaxes(750, 18, 5);
  // TVA = round(135) = 135; CAC = round(135 * 0.05 = 6.75) = 7
  assert.equal(t.totalHT, 750);
  assert.equal(t.tva, 135);
  assert.equal(t.centimeAdditionnel, 7);
  assert.equal(t.totalTTC, 892);
});

test('Détection stock faible et rupture', () => {
  assert.equal(getNiveauStock({ stock: 0, seuilAlerte: 5 }), 'rupture');
  assert.equal(getNiveauStock({ stock: 5, seuilAlerte: 5 }), 'faible');
  assert.equal(getNiveauStock({ stock: 6, seuilAlerte: 5 }), 'ok');
});

test('Création d’avoir négatif et prévention des annulations excessives', () => {
  const venteOrigine: Vente = {
    id: 1,
    dateHeure: '2026-12-18T10:00:00.000Z',
    modePaiement: 'especes',
    totalHT: 9000,
    tva: 1620,
    centimeAdditionnel: 81,
    totalTTC: 10701,
    vendeur: 'Vendeur 1',
    statut: 'validee',
    tauxTva: 18,
    tauxCentimeAdditionnel: 5,
  };
  const lignes: LigneVente[] = [
    { id: 1, venteId: 1, produitId: 'A01', quantite: 10, prixUnitaire: 200, prixAchatUnitaire: 140 },
    { id: 2, venteId: 1, produitId: 'A02', quantite: 2, prixUnitaire: 1000, prixAchatUnitaire: 780 },
  ];

  // Avoir partiel valide (5 pains)
  const avoir1 = preparerAvoir(venteOrigine, { A01: 5 }, [venteOrigine], lignes);
  assert.equal(avoir1.valide, true);
  assert.equal(avoir1.totauxNegatifs?.totalHT, -1000);
  assert.equal(avoir1.totauxNegatifs?.tva, -180);
  assert.equal(avoir1.totauxNegatifs?.centimeAdditionnel, -9);
  assert.equal(avoir1.totauxNegatifs?.totalTTC, -1189);
  assert.equal(avoir1.lignesNegatives?.[0].quantite, -5);

  // Après cet avoir, tenter d’annuler 6 pains doit échouer (il n’en reste que 5)
  const venteAvoir1: Vente = {
    id: 2,
    dateHeure: '2026-12-18T11:00:00.000Z',
    modePaiement: 'especes',
    totalHT: -1000,
    tva: -180,
    centimeAdditionnel: -9,
    totalTTC: -1189,
    vendeur: 'Vendeur 1',
    statut: 'avoir',
    venteOrigineId: 1,
  };
  const ligneAvoir1: LigneVente = {
    id: 3,
    venteId: 2,
    produitId: 'A01',
    quantite: -5,
    prixUnitaire: 200,
    prixAchatUnitaire: 140,
  };

  const excessif = preparerAvoir(
    venteOrigine,
    { A01: 6 },
    [venteOrigine, venteAvoir1],
    [...lignes, ligneAvoir1],
  );
  assert.equal(excessif.valide, false);
  assert.match(excessif.erreur ?? '', /excessive/);
});

test('Calcul de la marge brute nette avec coût figé et avoirs déduits', () => {
  const now = new Date('2026-12-18T12:00:00');
  const ventes: Vente[] = [
    {
      id: 1,
      dateHeure: now.toISOString(),
      modePaiement: 'mobile_money',
      totalHT: 2000,
      tva: 360,
      centimeAdditionnel: 18,
      totalTTC: 2378,
      vendeur: 'Vendeur 1',
      statut: 'validee',
    },
    {
      id: 2,
      dateHeure: now.toISOString(),
      modePaiement: 'mobile_money',
      totalHT: -400,
      tva: -72,
      centimeAdditionnel: -4,
      totalTTC: -476,
      vendeur: 'Vendeur 1',
      statut: 'avoir',
      venteOrigineId: 1,
    },
  ];
  const lignes: LigneVente[] = [
    { id: 1, venteId: 1, produitId: 'A01', quantite: 10, prixUnitaire: 200, prixAchatUnitaire: 140 },
    { id: 2, venteId: 2, produitId: 'A01', quantite: -2, prixUnitaire: 200, prixAchatUnitaire: 140 },
  ];

  // Produit modifié ultérieurement : la marge doit rester basée sur prixAchatUnitaire = 140
  const produitsModifies = [{ ...PRODUITS_INITIAUX[0], prixAchat: 180 }];
  const stats = calculerStatistiques(ventes, lignes, produitsModifies, now);

  assert.equal(stats.caHTNetTotal, 1600);
  assert.equal(stats.coutAchatNetTotal, 1120); // 8 * 140
  assert.equal(stats.margeBruteTotale, 480); // 1600 - 1120
  assert.equal(stats.centimeNetTotal, 14);
  assert.equal(stats.topProduits[0].quantiteNette, 8);
});

test('Validation du format de sauvegarde JSON', () => {
  const invalide = validerSauvegardeJSON({ produits: [] });
  assert.equal(invalide.valide, false);

  const valide = validerSauvegardeJSON({
    format: 'caisse-pro-backup',
    schemaVersion: 2,
    produits: PRODUITS_INITIAUX,
    ventes: [],
    lignes_vente: [],
    approvisionnements: [],
  });
  assert.equal(valide.valide, true);
});

test('Calcul de la monnaie à rendre (espèces)', () => {
  const ok = calculerMonnaieRendue(10701, 15000);
  assert.equal(ok.suffisant, true);
  assert.equal(ok.monnaieRendue, 4299);
  assert.equal(ok.manque, 0);

  const insuff = calculerMonnaieRendue(10701, 10000);
  assert.equal(insuff.suffisant, false);
  assert.equal(insuff.manque, 701);
});

test('Clôture journalière (Rapport Z) par mode de paiement et vendeur', () => {
  const dateStr = '2026-12-18';
  const ventes: Vente[] = [
    {
      id: 1,
      dateHeure: '2026-12-18T09:00:00',
      modePaiement: 'especes',
      totalHT: 2000,
      tva: 360,
      centimeAdditionnel: 18,
      totalTTC: 2378,
      vendeur: 'Alice',
      statut: 'validee',
    },
    {
      id: 2,
      dateHeure: '2026-12-18T11:30:00',
      modePaiement: 'mobile_money',
      totalHT: 1000,
      tva: 180,
      centimeAdditionnel: 9,
      totalTTC: 1189,
      vendeur: 'Bob',
      statut: 'validee',
    },
    {
      id: 3,
      dateHeure: '2026-12-17T15:00:00',
      modePaiement: 'especes',
      totalHT: 5000,
      tva: 900,
      centimeAdditionnel: 45,
      totalTTC: 5945,
      vendeur: 'Alice',
      statut: 'validee',
    },
  ];
  const lignes: LigneVente[] = [
    { id: 1, venteId: 1, produitId: 'A01', quantite: 10, prixUnitaire: 200, prixAchatUnitaire: 140 },
    { id: 2, venteId: 2, produitId: 'A02', quantite: 1, prixUnitaire: 1000, prixAchatUnitaire: 780 },
    { id: 3, venteId: 3, produitId: 'A02', quantite: 5, prixUnitaire: 1000, prixAchatUnitaire: 780 },
  ];

  const cloture = calculerClotureJournaliere(ventes, lignes, dateStr);
  assert.equal(cloture.nbVentes, 2);
  assert.equal(cloture.totalHT, 3000);
  assert.equal(cloture.totalTTC, 3567);
  assert.equal(cloture.especesTTC, 2378);
  assert.equal(cloture.mobileMoneyTTC, 1189);
  assert.equal(cloture.margeBruteHT, 820); // 3000 - (1400 + 780)
  assert.equal(cloture.parVendeur.length, 2);
});

test('Texte WhatsApp pour Facture avec monnaie rendue', () => {
  const texte = genererTexteDocument({
    typeDoc: 'facture',
    nomBoutique: 'PonteCaisse',
    devise: 'FCFA',
    vente: {
      id: 12,
      dateHeure: '2026-12-18T10:00:00',
      modePaiement: 'especes',
      totalHT: 9000,
      tva: 1620,
      centimeAdditionnel: 81,
      totalTTC: 10701,
      vendeur: 'Alice',
      statut: 'validee',
      montantRecu: 15000,
      monnaieRendue: 4299,
    },
    lignes: [
      { venteId: 12, produitId: 'A01', nomProduit: 'Pain 250 g', quantite: 10, prixUnitaire: 200, prixAchatUnitaire: 140 },
    ],
    tauxTva: 18,
    tauxCentime: 5,
    nomClient: 'Jean Mbemba',
  });
  assert.match(texte, /FACTURE #12/);
  assert.match(texte, /Jean Mbemba/);
  assert.match(texte, /10 701 FCFA/);
  assert.match(texte, /4 299 FCFA/);
});

test('Remise exceptionnelle (% et FCFA) calculée avant TVA 18 % + centime additionnel 5 %', () => {
  // 10 pains = 2 000 HT, remise 10 % = 200 -> HT net = 1 800, TVA = 324, CAC = 16, TTC = 2 140
  const totPct = calculerTotauxPanier(
    [{ produitId: 'A01', quantite: 10 }],
    PRODUITS_INITIAUX,
    18,
    5,
    { type: 'pct', valeur: 10 },
  );
  assert.equal(totPct.totalHTBrut, 2000);
  assert.equal(totPct.remise, 200);
  assert.equal(totPct.totalHT, 1800);
  assert.equal(totPct.tva, 324);
  assert.equal(totPct.centimeAdditionnel, 16);
  assert.equal(totPct.totalTTC, 2140);

  // Remise fixe bornée au total HT brut
  const totFcfa = calculerTotauxPanier(
    [{ produitId: 'A01', quantite: 5 }],
    PRODUITS_INITIAUX,
    18,
    5,
    { type: 'fcfa', valeur: 5000 },
  );
  assert.equal(totFcfa.totalHTBrut, 1000);
  assert.equal(totFcfa.remise, 1000);
  assert.equal(totFcfa.totalTTC, 0);
});

test('Export CSV Excel français avec BOM UTF-8 et séparateur point-virgule', () => {
  const csv = genererCsvVentes([
    {
      id: 1,
      dateHeure: '2026-12-18T10:00:00.000Z',
      modePaiement: 'especes',
      totalHTBrut: 2000,
      montantRemise: 200,
      totalHT: 1800,
      tva: 324,
      centimeAdditionnel: 16,
      totalTTC: 2140,
      vendeur: 'Vendeur 1',
      statut: 'validee',
      lignes: [
        { venteId: 1, produitId: 'A01', quantite: 10, prixUnitaire: 200, prixAchatUnitaire: 140 },
      ],
    },
  ]);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.match(csv, /Numero;Date;Vendeur;Statut;Vente_Origine;Paiement;Ref_Paiement/);
  assert.match(csv, /1;2026-12-18T10:00:00\.000Z;Vendeur 1;validee;;especes;;2000;200;1800;324;16;2140/);
});

test('Agrégation des ventes sur les 7 derniers jours', () => {
  const ref = new Date('2026-12-18T15:00:00');
  const points = calculerVentes7Jours(
    [
      {
        id: 1,
        dateHeure: '2026-12-18T10:00:00',
        modePaiement: 'especes',
        totalHT: 1000,
        tva: 180,
        centimeAdditionnel: 9,
        totalTTC: 1189,
        vendeur: 'Vendeur 1',
        statut: 'validee',
      },
      {
        id: 2,
        dateHeure: '2026-12-16T10:00:00',
        modePaiement: 'mobile_money',
        totalHT: 2000,
        tva: 360,
        centimeAdditionnel: 18,
        totalTTC: 2378,
        vendeur: 'Vendeur 2',
        statut: 'validee',
      },
    ],
    ref,
  );
  assert.equal(points.length, 7);
  assert.equal(points[6].totalTTC, 1189);
  assert.equal(points[4].totalTTC, 2378);
});
