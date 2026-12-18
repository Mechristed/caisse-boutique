export type ModePaiement = 'especes' | 'mobile_money';
export type StatutVente = 'validee' | 'avoir';
export type OngletApp = 'caisse' | 'produits' | 'approvisionnements' | 'historique' | 'statistiques';
export type NiveauStock = 'ok' | 'faible' | 'rupture';
export type TypeDocument = 'ticket' | 'recu' | 'facture';
export type TypeRemise = 'pct' | 'fcfa';

export interface RemisePanier {
  type: TypeRemise;
  valeur: number;
}

export interface Produit {
  id: string;
  nom: string;
  categorie: string;
  prixVente: number; // HT en FCFA
  prixAchat: number; // Coût unitaire HT en FCFA (démo)
  stock: number;
  seuilAlerte: number;
}

export interface Vente {
  id?: number;
  dateHeure: string; // ISO string
  modePaiement: ModePaiement;
  totalHT: number;
  tva: number;
  centimeAdditionnel: number;
  totalTTC: number;
  vendeur: string;
  statut: StatutVente;
  venteOrigineId?: number;
  tauxTva?: number;
  tauxCentimeAdditionnel?: number;
  montantRecu?: number;
  monnaieRendue?: number;
  totalHTBrut?: number;
  typeRemise?: TypeRemise;
  valeurRemise?: number;
  montantRemise?: number;
  referencePaiement?: string;
}

export interface LigneVente {
  id?: number;
  venteId: number;
  produitId: string;
  nomProduit?: string;
  quantite: number; // positif pour vente, négatif pour avoir
  prixUnitaire: number; // HT appliqué à la vente
  prixAchatUnitaire: number; // coût figé à la vente
}

export interface Approvisionnement {
  id?: number;
  produitId: string;
  quantite: number;
  prixAchat: number;
  date: string; // ISO string
  fournisseur: string;
}

export interface ParametresBoutique {
  id: 'principal';
  nomBoutique: string;
  telephoneBoutique?: string;
  adresseBoutique?: string;
  derniereSauvegarde?: string;
  devise: string;
  tva: number; // 18
  centimeAdditionnel: number; // 5 (% de la TVA)
  vendeurActif: string;
  vendeurs?: string[];
  theme: 'clair' | 'sombre';
  dbVersion?: number;
}

export interface ElementPanier {
  produitId: string;
  quantite: number;
}

export interface TotauxPanier {
  totalHTBrut: number;
  remise: number;
  totalHT: number;
  tva: number;
  centimeAdditionnel: number;
  totalTaxes: number;
  totalTTC: number;
}

export interface VenteComplete extends Vente {
  id: number;
  lignes: LigneVente[];
}

export interface DonneesInitiales {
  boutique: {
    nom: string;
    devise: string;
    tva: number;
    centimeAdditionnel?: number;
  };
  vendeurs: string[];
  produits: Produit[];
  _note?: string;
}

export interface SauvegardeJSON {
  format: 'caisse-pro-backup';
  schemaVersion: number;
  exportedAt: string;
  parametres?: ParametresBoutique;
  produits: Produit[];
  ventes: Vente[];
  lignes_vente: LigneVente[];
  approvisionnements: Approvisionnement[];
}
