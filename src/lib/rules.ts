import type {
  Approvisionnement,
  ElementPanier,
  LigneVente,
  NiveauStock,
  Produit,
  RemisePanier,
  SauvegardeJSON,
  TotauxPanier,
  Vente,
  VenteComplete,
} from '../types/caisse';

export const TAUX_TVA_DEFAUT = 18;
export const TAUX_CENTIME_ADDITIONNEL_DEFAUT = 5; // 5 % de la TVA

/**
 * Calcule le montant de la remise (en % ou en FCFA) borné au total HT brut.
 */
export function calculerMontantRemise(totalHTBrut: number, remise?: RemisePanier | null): number {
  const brut = Math.max(0, Math.round(totalHTBrut));
  if (!remise || !Number.isFinite(remise.valeur) || remise.valeur <= 0) return 0;
  if (remise.type === 'pct') {
    const pct = Math.min(100, Math.max(0, remise.valeur));
    return Math.round((brut * pct) / 100);
  }
  return Math.min(brut, Math.round(remise.valeur));
}

/**
 * Calcule HT brut, remise éventuelle, HT net, TVA (18 %), centime additionnel (5 % de la TVA) et TTC
 * avec arrondi au franc CFA entier pour éviter les erreurs flottantes.
 */
export function calculerTaxes(
  totalHTBrut: number,
  tauxTva = TAUX_TVA_DEFAUT,
  tauxCentime = TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  remise?: RemisePanier | null,
): TotauxPanier {
  const brut = Math.round(totalHTBrut);
  const montantRemise = calculerMontantRemise(brut, remise);
  const htArrondi = brut - montantRemise;
  const tva = Math.round((htArrondi * tauxTva) / 100);
  const centimeAdditionnel = Math.round((tva * tauxCentime) / 100);
  const totalTaxes = tva + centimeAdditionnel;
  const totalTTC = htArrondi + totalTaxes;

  return {
    totalHTBrut: brut,
    remise: montantRemise,
    totalHT: htArrondi,
    tva,
    centimeAdditionnel,
    totalTaxes,
    totalTTC,
  };
}

/**
 * Calcule les totaux d'un panier à partir de la liste des produits actuels et de la remise éventuelle.
 */
export function calculerTotauxPanier(
  panier: ElementPanier[],
  produits: Produit[],
  tauxTva = TAUX_TVA_DEFAUT,
  tauxCentime = TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  remise?: RemisePanier | null,
): TotauxPanier {
  const mapProduits = new Map(produits.map((p) => [p.id, p]));
  let totalHTBrut = 0;

  for (const item of panier) {
    const produit = mapProduits.get(item.produitId);
    if (!produit || item.quantite <= 0) continue;
    totalHTBrut += Math.round(produit.prixVente) * item.quantite;
  }

  return calculerTaxes(totalHTBrut, tauxTva, tauxCentime, remise);
}

/**
 * Détermine le niveau d'alerte d'un produit selon son stock et son seuil.
 */
export function getNiveauStock(produit: Pick<Produit, 'stock' | 'seuilAlerte'>): NiveauStock {
  if (produit.stock <= 0) return 'rupture';
  if (produit.stock <= produit.seuilAlerte) return 'faible';
  return 'ok';
}

export interface ValidationStockResult {
  valide: boolean;
  erreur?: string;
  produitId?: string;
}

/**
 * Vérifie que toutes les lignes du panier sont valides (quantité > 0 et <= stock).
 */
export function validerPanierStock(
  panier: ElementPanier[],
  produits: Produit[],
): ValidationStockResult {
  if (panier.length === 0) {
    return { valide: false, erreur: 'Le panier est vide.' };
  }

  const mapProduits = new Map(produits.map((p) => [p.id, p]));
  for (const item of panier) {
    const produit = mapProduits.get(item.produitId);
    if (!produit) {
      return {
        valide: false,
        erreur: `Produit introuvable : ${item.produitId}.`,
        produitId: item.produitId,
      };
    }
    if (!Number.isInteger(item.quantite) || item.quantite <= 0) {
      return {
        valide: false,
        erreur: `La quantité pour ${produit.nom} doit être un entier positif.`,
        produitId: produit.id,
      };
    }
    if (item.quantite > produit.stock) {
      return {
        valide: false,
        erreur: `Stock insuffisant pour ${produit.nom} (${produit.id}) : disponible ${produit.stock}, demandé ${item.quantite}.`,
        produitId: produit.id,
      };
    }
  }

  return { valide: true };
}

/**
 * Retourne les quantités restantes annulables par produit pour une vente d'origine.
 */
export function calculerQuantitesRestantesAnnulables(
  venteOrigineId: number,
  toutesVentes: Vente[],
  toutesLignes: LigneVente[],
): Map<string, number> {
  const mapRestant = new Map<string, number>();

  for (const l of toutesLignes) {
    if (l.venteId === venteOrigineId && l.quantite > 0) {
      mapRestant.set(l.produitId, (mapRestant.get(l.produitId) ?? 0) + l.quantite);
    }
  }

  const avoirsIds = new Set(
    toutesVentes
      .filter((v) => v.statut === 'avoir' && v.venteOrigineId === venteOrigineId && v.id != null)
      .map((v) => v.id as number),
  );

  for (const l of toutesLignes) {
    if (avoirsIds.has(l.venteId) && l.quantite < 0) {
      const courant = mapRestant.get(l.produitId) ?? 0;
      mapRestant.set(l.produitId, courant + l.quantite); // quantite négative
    }
  }

  return mapRestant;
}

export interface PreparationAvoir {
  valide: boolean;
  erreur?: string;
  totauxNegatifs?: TotauxPanier;
  lignesNegatives?: Array<Omit<LigneVente, 'id' | 'venteId'>>;
}

/**
 * Prépare et valide un avoir (partiel ou total) sur une vente validée.
 * Empêche toute annulation dépassant les quantités initialement vendues.
 */
export function preparerAvoir(
  venteOrigine: Vente,
  quantitesAnnulees: Record<string, number>,
  toutesVentes: Vente[],
  toutesLignes: LigneVente[],
): PreparationAvoir {
  if (venteOrigine.statut !== 'validee' || venteOrigine.id == null) {
    return { valide: false, erreur: 'Seule une vente validée peut faire l’objet d’un avoir.' };
  }

  const restantes = calculerQuantitesRestantesAnnulables(
    venteOrigine.id,
    toutesVentes,
    toutesLignes,
  );
  const lignesOrigine = toutesLignes.filter((l) => l.venteId === venteOrigine.id);
  const lignesParProduit = new Map(lignesOrigine.map((l) => [l.produitId, l]));

  const lignesNegatives: Array<Omit<LigneVente, 'id' | 'venteId'>> = [];
  let totalHTPositif = 0;

  for (const [produitId, qte] of Object.entries(quantitesAnnulees)) {
    if (!qte || qte === 0) continue;
    if (!Number.isInteger(qte) || qte < 0) {
      return {
        valide: false,
        erreur: `La quantité à annuler pour ${produitId} doit être un entier positif.`,
      };
    }
    const maxAnnulable = restantes.get(produitId) ?? 0;
    if (qte > maxAnnulable) {
      return {
        valide: false,
        erreur: `Annulation excessive pour ${produitId} : maximum ${maxAnnulable}, demandé ${qte}.`,
      };
    }
    const ligneOrigine = lignesParProduit.get(produitId);
    if (!ligneOrigine) {
      return {
        valide: false,
        erreur: `Produit ${produitId} absent de la vente #${venteOrigine.id}.`,
      };
    }

    totalHTPositif += Math.round(ligneOrigine.prixUnitaire) * qte;
    lignesNegatives.push({
      produitId,
      nomProduit: ligneOrigine.nomProduit,
      quantite: -qte,
      prixUnitaire: ligneOrigine.prixUnitaire,
      prixAchatUnitaire: ligneOrigine.prixAchatUnitaire,
    });
  }

  if (lignesNegatives.length === 0) {
    return { valide: false, erreur: 'Sélectionnez au moins un article à annuler.' };
  }

  const tauxTva = venteOrigine.tauxTva ?? TAUX_TVA_DEFAUT;
  const tauxCentime = venteOrigine.tauxCentimeAdditionnel ?? TAUX_CENTIME_ADDITIONNEL_DEFAUT;
  const brutOrigine = venteOrigine.totalHTBrut ?? totalHTPositif;
  const ratioRemise =
    venteOrigine.montantRemise && venteOrigine.montantRemise > 0 && brutOrigine > 0
      ? venteOrigine.totalHT / brutOrigine
      : 1;
  const totalHTNetAvoir = Math.round(totalHTPositif * ratioRemise);
  const remiseAvoir = totalHTPositif - totalHTNetAvoir;
  const pos = calculerTaxes(totalHTNetAvoir, tauxTva, tauxCentime);

  return {
    valide: true,
    lignesNegatives,
    totauxNegatifs: {
      totalHTBrut: -totalHTPositif,
      remise: -remiseAvoir,
      totalHT: -pos.totalHT,
      tva: -pos.tva,
      centimeAdditionnel: -pos.centimeAdditionnel,
      totalTaxes: -pos.totalTaxes,
      totalTTC: -pos.totalTTC,
    },
  };
}

/**
 * Calcule le début de la semaine (lundi 00:00:00 local) pour une date donnée.
 */
export function getDebutSemaineLocale(reference: Date): Date {
  const d = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const jour = d.getDay(); // 0 = dimanche, 1 = lundi
  const decalage = jour === 0 ? -6 : 1 - jour;
  d.setDate(d.getDate() + decalage);
  return d;
}

export function estMemeJourLocal(isoDate: string, reference: Date): boolean {
  const d = new Date(isoDate);
  return (
    d.getFullYear() === reference.getFullYear() &&
    d.getMonth() === reference.getMonth() &&
    d.getDate() === reference.getDate()
  );
}

export function estDansSemaineLocale(isoDate: string, reference: Date): boolean {
  const d = new Date(isoDate);
  const debut = getDebutSemaineLocale(reference);
  const fin = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + 7);
  return d >= debut && d < fin;
}

export interface ProduitTop {
  produitId: string;
  nom: string;
  quantiteNette: number;
  caHTNet: number;
  coutNet: number;
  margeBrute: number;
}

export interface ResumeStatistiques {
  caTTCJour: number;
  caHTJour: number;
  tvaJour: number;
  centimeJour: number;
  nbVentesJour: number;
  caTTCSemaine: number;
  caHTSemaine: number;
  nbVentesSemaine: number;
  caHTNetTotal: number;
  caTTCNetTotal: number;
  tvaNetTotal: number;
  centimeNetTotal: number;
  coutAchatNetTotal: number;
  margeBruteTotale: number;
  margeBrutePct: number;
  nbVentesTotal: number;
  nbAvoirsTotal: number;
  panierMoyenTTC: number;
  parModePaiement: { especes: number; mobile_money: number };
  topProduits: ProduitTop[];
}

/**
 * Calcule tous les indicateurs de statistiques nettes (ventes + avoirs négatifs).
 * La marge brute utilise le prixAchatUnitaire figé dans chaque ligne_vente.
 */
export function calculerStatistiques(
  ventes: Vente[],
  lignes: LigneVente[],
  produits: Produit[],
  maintenant = new Date(),
): ResumeStatistiques {
  let caTTCJour = 0;
  let caHTJour = 0;
  let tvaJour = 0;
  let centimeJour = 0;
  let nbVentesJour = 0;

  let caTTCSemaine = 0;
  let caHTSemaine = 0;
  let nbVentesSemaine = 0;

  let caHTNetTotal = 0;
  let caTTCNetTotal = 0;
  let tvaNetTotal = 0;
  let centimeNetTotal = 0;
  let nbVentesTotal = 0;
  let nbAvoirsTotal = 0;

  const parModePaiement = { especes: 0, mobile_money: 0 };

  for (const v of ventes) {
    const centime = v.centimeAdditionnel ?? 0;
    caHTNetTotal += v.totalHT;
    tvaNetTotal += v.tva;
    centimeNetTotal += centime;
    caTTCNetTotal += v.totalTTC;

    if (v.modePaiement === 'mobile_money') {
      parModePaiement.mobile_money += v.totalTTC;
    } else {
      parModePaiement.especes += v.totalTTC;
    }

    if (v.statut === 'avoir') {
      nbAvoirsTotal += 1;
    } else {
      nbVentesTotal += 1;
    }

    if (estMemeJourLocal(v.dateHeure, maintenant)) {
      caTTCJour += v.totalTTC;
      caHTJour += v.totalHT;
      tvaJour += v.tva;
      centimeJour += centime;
      if (v.statut === 'validee') nbVentesJour += 1;
    }

    if (estDansSemaineLocale(v.dateHeure, maintenant)) {
      caTTCSemaine += v.totalTTC;
      caHTSemaine += v.totalHT;
      if (v.statut === 'validee') nbVentesSemaine += 1;
    }
  }

  const mapProduits = new Map(produits.map((p) => [p.id, p]));
  const mapTop = new Map<string, ProduitTop>();
  let coutAchatNetTotal = 0;

  for (const l of lignes) {
    const prod = mapProduits.get(l.produitId);
    const coutUnitaire = l.prixAchatUnitaire ?? prod?.prixAchat ?? 0;
    const caLigne = Math.round(l.prixUnitaire) * l.quantite;
    const coutLigne = Math.round(coutUnitaire) * l.quantite;
    coutAchatNetTotal += coutLigne;

    const existant = mapTop.get(l.produitId) ?? {
      produitId: l.produitId,
      nom: l.nomProduit ?? prod?.nom ?? l.produitId,
      quantiteNette: 0,
      caHTNet: 0,
      coutNet: 0,
      margeBrute: 0,
    };

    existant.quantiteNette += l.quantite;
    existant.caHTNet += caLigne;
    existant.coutNet += coutLigne;
    existant.margeBrute = existant.caHTNet - existant.coutNet;
    mapTop.set(l.produitId, existant);
  }

  const margeBruteTotale = caHTNetTotal - coutAchatNetTotal;
  const margeBrutePct = caHTNetTotal > 0 ? Math.round((margeBruteTotale / caHTNetTotal) * 1000) / 10 : 0;
  const panierMoyenTTC = nbVentesTotal > 0 ? Math.round(caTTCNetTotal / nbVentesTotal) : 0;

  const topProduits = Array.from(mapTop.values())
    .filter((p) => p.quantiteNette > 0)
    .sort((a, b) => b.quantiteNette - a.quantiteNette || b.caHTNet - a.caHTNet);

  return {
    caTTCJour,
    caHTJour,
    tvaJour,
    centimeJour,
    nbVentesJour,
    caTTCSemaine,
    caHTSemaine,
    nbVentesSemaine,
    caHTNetTotal,
    caTTCNetTotal,
    tvaNetTotal,
    centimeNetTotal,
    coutAchatNetTotal,
    margeBruteTotale,
    margeBrutePct,
    nbVentesTotal,
    nbAvoirsTotal,
    panierMoyenTTC,
    parModePaiement,
    topProduits,
  };
}

/**
 * Valide strictement la structure d'un fichier de sauvegarde JSON avant import.
 */
export function validerSauvegardeJSON(raw: unknown): {
  valide: boolean;
  erreur?: string;
  data?: SauvegardeJSON;
} {
  if (!raw || typeof raw !== 'object') {
    return { valide: false, erreur: 'Le fichier JSON est invalide.' };
  }
  const obj = raw as Record<string, unknown>;
  if (
    !Array.isArray(obj.produits) ||
    !Array.isArray(obj.ventes) ||
    !Array.isArray(obj.lignes_vente) ||
    !Array.isArray(obj.approvisionnements)
  ) {
    return {
      valide: false,
      erreur:
        'Structure invalide : les tableaux produits, ventes, lignes_vente et approvisionnements sont requis.',
    };
  }

  for (const p of obj.produits) {
    if (
      !p ||
      typeof p !== 'object' ||
      typeof (p as Produit).id !== 'string' ||
      typeof (p as Produit).nom !== 'string' ||
      typeof (p as Produit).prixVente !== 'number' ||
      typeof (p as Produit).stock !== 'number'
    ) {
      return { valide: false, erreur: 'Un produit dans la sauvegarde est mal formé.' };
    }
    if ((p as Produit).stock < 0) {
      return { valide: false, erreur: `Stock négatif détecté pour ${(p as Produit).id}.` };
    }
  }

  for (const a of obj.approvisionnements) {
    if (
      !a ||
      typeof a !== 'object' ||
      typeof (a as Approvisionnement).produitId !== 'string' ||
      typeof (a as Approvisionnement).quantite !== 'number' ||
      (a as Approvisionnement).quantite <= 0
    ) {
      return { valide: false, erreur: 'Un approvisionnement dans la sauvegarde est invalide.' };
    }
  }

  const backup: SauvegardeJSON = {
    format: 'caisse-pro-backup',
    schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 2,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    parametres: obj.parametres as SauvegardeJSON['parametres'],
    produits: obj.produits as Produit[],
    ventes: (obj.ventes as Vente[]).map((v) => ({
      ...v,
      centimeAdditionnel: typeof v.centimeAdditionnel === 'number' ? v.centimeAdditionnel : 0,
    })),
    lignes_vente: obj.lignes_vente as LigneVente[],
    approvisionnements: obj.approvisionnements as Approvisionnement[],
  };

  return { valide: true, data: backup };
}

/**
 * Simule la mise à jour du stock après une vente (utilisée pour les tests et prévisualisations).
 */
export function appliquerStockApresVente(
  produits: Produit[],
  panier: ElementPanier[],
): Produit[] {
  const check = validerPanierStock(panier, produits);
  if (!check.valide) {
    throw new Error(check.erreur);
  }
  const mapQte = new Map(panier.map((item) => [item.produitId, item.quantite]));
  return produits.map((p) => {
    const q = mapQte.get(p.id) ?? 0;
    return q > 0 ? { ...p, stock: p.stock - q } : p;
  });
}

export interface ResultatMonnaie {
  suffisant: boolean;
  monnaieRendue: number;
  manque: number;
}

/**
 * Calcule la monnaie à rendre pour un règlement en espèces.
 */
export function calculerMonnaieRendue(totalTTC: number, montantRecu: number): ResultatMonnaie {
  const total = Math.round(totalTTC);
  const recu = Math.round(montantRecu);
  if (recu >= total) {
    return { suffisant: true, monnaieRendue: recu - total, manque: 0 };
  }
  return { suffisant: false, monnaieRendue: 0, manque: total - recu };
}

export interface ParVendeurCloture {
  vendeur: string;
  nbVentes: number;
  nbAvoirs: number;
  totalTTC: number;
}

export interface ClotureJournaliere {
  dateCible: string; // YYYY-MM-DD
  nbVentes: number;
  nbAvoirs: number;
  totalHT: number;
  tva: number;
  centimeAdditionnel: number;
  totalTTC: number;
  especesTTC: number;
  mobileMoneyTTC: number;
  coutAchatHT: number;
  margeBruteHT: number;
  parVendeur: ParVendeurCloture[];
}

/**
 * Calcule le rapport de clôture journalière (Rapport Z) pour une date locale donnée.
 */
export function calculerClotureJournaliere(
  ventes: Vente[],
  lignes: LigneVente[],
  dateIsoLocale: string, // YYYY-MM-DD
): ClotureJournaliere {
  const [annee, mois, jour] = dateIsoLocale.split('-').map(Number);
  const ref = new Date(annee, (mois || 1) - 1, jour || 1);

  const ventesJour = ventes.filter((v) => estMemeJourLocal(v.dateHeure, ref));
  const idsJour = new Set(ventesJour.map((v) => v.id).filter((id): id is number => id != null));

  let nbVentes = 0;
  let nbAvoirs = 0;
  let totalHT = 0;
  let tva = 0;
  let centimeAdditionnel = 0;
  let totalTTC = 0;
  let especesTTC = 0;
  let mobileMoneyTTC = 0;

  const mapVendeur = new Map<string, ParVendeurCloture>();

  for (const v of ventesJour) {
    totalHT += v.totalHT;
    tva += v.tva;
    centimeAdditionnel += v.centimeAdditionnel ?? 0;
    totalTTC += v.totalTTC;

    if (v.modePaiement === 'mobile_money') mobileMoneyTTC += v.totalTTC;
    else especesTTC += v.totalTTC;

    const nomVendeur = v.vendeur || 'Vendeur 1';
    const entry = mapVendeur.get(nomVendeur) ?? {
      vendeur: nomVendeur,
      nbVentes: 0,
      nbAvoirs: 0,
      totalTTC: 0,
    };

    if (v.statut === 'avoir') {
      nbAvoirs += 1;
      entry.nbAvoirs += 1;
    } else {
      nbVentes += 1;
      entry.nbVentes += 1;
    }
    entry.totalTTC += v.totalTTC;
    mapVendeur.set(nomVendeur, entry);
  }

  let coutAchatHT = 0;
  for (const l of lignes) {
    if (!idsJour.has(l.venteId)) continue;
    coutAchatHT += Math.round(l.prixAchatUnitaire ?? 0) * l.quantite;
  }

  return {
    dateCible: dateIsoLocale,
    nbVentes,
    nbAvoirs,
    totalHT,
    tva,
    centimeAdditionnel,
    totalTTC,
    especesTTC,
    mobileMoneyTTC,
    coutAchatHT,
    margeBruteHT: totalHT - coutAchatHT,
    parVendeur: Array.from(mapVendeur.values()).sort((a, b) => b.totalTTC - a.totalTTC),
  };
}

/**
 * Formate un entier en FCFA sans dépendre de Intl (utilisable dans les tests Node et WhatsApp).
 */
function fmt(montant: number, devise = 'FCFA'): string {
  const arr = Math.round(montant);
  const abs = Math.abs(arr).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${arr < 0 ? '-' : ''}${abs} ${devise}`;
}

/**
 * Génère le texte brut d'un Ticket, Reçu ou Facture prêt à partager sur WhatsApp.
 */
export function genererTexteDocument(params: {
  typeDoc: 'ticket' | 'recu' | 'facture';
  nomBoutique: string;
  telephoneBoutique?: string;
  adresseBoutique?: string;
  devise: string;
  vente: Vente & { id: number };
  lignes: LigneVente[];
  tauxTva: number;
  tauxCentime: number;
  nomClient?: string;
}): string {
  const {
    typeDoc,
    nomBoutique,
    telephoneBoutique,
    adresseBoutique,
    devise,
    vente,
    lignes,
    tauxTva,
    tauxCentime,
    nomClient,
  } = params;
  const estAvoir = vente.statut === 'avoir';
  const titre = estAvoir
    ? `AVOIR #${vente.id} (Réf. #${vente.venteOrigineId})`
    : typeDoc === 'facture'
      ? `FACTURE #${vente.id}`
      : typeDoc === 'recu'
        ? `REÇU #${vente.id}`
        : `TICKET #${vente.id}`;

  const dateTexte = new Date(vente.dateHeure).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const mode = vente.modePaiement === 'mobile_money' ? 'Mobile Money' : 'Espèces';

  const header = [
    `*${nomBoutique}*`,
    ...(adresseBoutique?.trim() ? [adresseBoutique.trim()] : []),
    ...(telephoneBoutique?.trim() ? [`Tél : ${telephoneBoutique.trim()}`] : []),
    titre,
    `Date : ${dateTexte}`,
    `Vendeur : ${vente.vendeur}`,
    ...(nomClient?.trim() ? [`Client : ${nomClient.trim()}`] : []),
    `Paiement : ${mode}${vente.referencePaiement?.trim() ? ` (Réf. ${vente.referencePaiement.trim()})` : ''}`,
    '---',
  ];

  const items = lignes.map(
    (l) => `• ${l.nomProduit ?? l.produitId} (${l.quantite} × ${l.prixUnitaire}) = ${fmt(l.quantite * l.prixUnitaire, devise)} HT`,
  );

  const footer = ['---'];
  if (vente.montantRemise && vente.montantRemise !== 0) {
    footer.push(`Total HT brut : ${fmt(vente.totalHTBrut ?? vente.totalHT + vente.montantRemise, devise)}`);
    footer.push(`Remise : -${fmt(Math.abs(vente.montantRemise), devise)}`);
  }
  footer.push(
    `Total HT : ${fmt(vente.totalHT, devise)}`,
    `TVA (${tauxTva} %) : ${fmt(vente.tva, devise)}`,
    `Centime add. (${tauxCentime} % TVA) : ${fmt(vente.centimeAdditionnel ?? 0, devise)}`,
    `*TOTAL TTC : ${fmt(vente.totalTTC, devise)}*`,
  );

  if (vente.modePaiement === 'especes' && !estAvoir && vente.montantRecu != null) {
    footer.push(`Montant reçu : ${fmt(vente.montantRecu, devise)}`);
    footer.push(`Monnaie rendue : ${fmt(vente.monnaieRendue ?? 0, devise)}`);
  }

  footer.push('', 'Merci pour votre confiance !');
  return [...header, ...items, ...footer].join('\n');
}

/**
 * Génère le texte du rapport de clôture journalière (Rapport Z) pour WhatsApp.
 */
export function genererTexteCloture(
  nomBoutique: string,
  devise: string,
  cloture: ClotureJournaliere,
): string {
  const lines = [
    `*${nomBoutique}*`,
    `CLÔTURE DE CAISSE — ${cloture.dateCible}`,
    '---',
    `Ventes validées : ${cloture.nbVentes}`,
    `Avoirs émis : ${cloture.nbAvoirs}`,
    `Total HT net : ${fmt(cloture.totalHT, devise)}`,
    `TVA (18 %) : ${fmt(cloture.tva, devise)}`,
    `Centime add. (5 % TVA) : ${fmt(cloture.centimeAdditionnel, devise)}`,
    `*TOTAL TTC NET : ${fmt(cloture.totalTTC, devise)}*`,
    '---',
    `Espèces : ${fmt(cloture.especesTTC, devise)}`,
    `Mobile Money : ${fmt(cloture.mobileMoneyTTC, devise)}`,
    `Marge brute HT : ${fmt(cloture.margeBruteHT, devise)}`,
  ];

  if (cloture.parVendeur.length > 0) {
    lines.push('---', 'Par vendeur :');
    for (const v of cloture.parVendeur) {
      lines.push(`• ${v.vendeur} : ${v.nbVentes} vente(s) — ${fmt(v.totalTTC, devise)}`);
    }
  }

  return lines.join('\n');
}

function escapeCsvCell(value: string | number | undefined): string {
  const raw = value == null ? '' : String(value);
  const safe = raw.replace(/"/g, '""');
  return /[;"\n\r]/.test(safe) ? `"${safe}"` : safe;
}

/**
 * Génère un fichier CSV compatible Excel français (séparateur ';' + BOM UTF-8)
 * pour la comptabilité de l'historique des ventes et avoirs.
 */
export function genererCsvVentes(ventes: VenteComplete[]): string {
  const header = [
    'Numero',
    'Date',
    'Vendeur',
    'Statut',
    'Vente_Origine',
    'Paiement',
    'Ref_Paiement',
    'HT_Brut',
    'Remise',
    'HT_Net',
    'TVA_18',
    'Centime_Add_5',
    'TTC',
    'Montant_Recu',
    'Monnaie_Rendue',
    'Articles',
  ];

  const rows = ventes.map((v) => {
    const articles = v.lignes
      .map((l) => `${l.produitId} x${l.quantite}`)
      .join(' | ');
    const htBrut = v.totalHTBrut ?? v.totalHT + (v.montantRemise ?? 0);
    return [
      v.id,
      v.dateHeure,
      v.vendeur,
      v.statut,
      v.venteOrigineId ?? '',
      v.modePaiement,
      v.referencePaiement ?? '',
      htBrut,
      v.montantRemise ?? 0,
      v.totalHT,
      v.tva,
      v.centimeAdditionnel ?? 0,
      v.totalTTC,
      v.montantRecu ?? '',
      v.monnaieRendue ?? '',
      articles,
    ]
      .map(escapeCsvCell)
      .join(';');
  });

  return '\uFEFF' + [header.join(';'), ...rows].join('\r\n');
}

export interface PointVenteJour {
  dateIso: string; // YYYY-MM-DD
  label: string; // ex. "lun."
  totalTTC: number;
  nbVentes: number;
}

/**
 * Agrège le chiffre d'affaires TTC net des 7 derniers jours (incluant aujourd'hui).
 */
export function calculerVentes7Jours(ventes: Vente[], maintenant = new Date()): PointVenteJour[] {
  const jours: PointVenteJour[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const label = d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
    let totalTTC = 0;
    let nbVentes = 0;
    for (const v of ventes) {
      if (estMemeJourLocal(v.dateHeure, d)) {
        totalTTC += v.totalTTC;
        if (v.statut === 'validee') nbVentes += 1;
      }
    }
    jours.push({ dateIso: `${y}-${m}-${day}`, label, totalTTC, nbVentes });
  }
  return jours;
}

