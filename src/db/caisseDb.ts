import {
  calculerTaxes,
  preparerAvoir,
  TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  TAUX_TVA_DEFAUT,
  validerSauvegardeJSON,
} from '../lib/rules';
import type {
  Approvisionnement,
  DonneesInitiales,
  ElementPanier,
  LigneVente,
  ModePaiement,
  ParametresBoutique,
  Produit,
  RemisePanier,
  SauvegardeJSON,
  Vente,
  VenteComplete,
} from '../types/caisse';

export const DB_NAME = 'caisseProDB';
export const DB_VERSION = 2;

const STORE_PRODUITS = 'produits';
const STORE_VENTES = 'ventes';
const STORE_LIGNES = 'lignes_vente';
const STORE_APPRO = 'approvisionnements';
const STORE_PARAMS = 'parametres';

const DEFAULT_PARAMS: ParametresBoutique = {
  id: 'principal',
  nomBoutique: 'PonteCaisse - Boutique',
  adresseBoutique: 'Pointe-Noire, République du Congo',
  telephoneBoutique: '',
  devise: 'FCFA',
  tva: TAUX_TVA_DEFAUT,
  centimeAdditionnel: TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  vendeurActif: 'Vendeur 1',
  vendeurs: ['Vendeur 1', 'Vendeur 2', 'Vendeur 3'],
  theme: 'clair',
  dbVersion: DB_VERSION,
};

const SEED_FALLBACK: DonneesInitiales = {
  boutique: {
    nom: 'PonteCaisse - Boutique',
    devise: 'FCFA',
    tva: 18,
    centimeAdditionnel: 5,
  },
  vendeurs: ['Vendeur 1', 'Vendeur 2', 'Vendeur 3'],
  produits: [
    { id: 'A01', nom: 'Pain 250 g', categorie: 'Alimentation', prixVente: 200, prixAchat: 140, stock: 40, seuilAlerte: 10 },
    { id: 'A02', nom: 'Sucre en morceaux 1 kg', categorie: 'Alimentation', prixVente: 1000, prixAchat: 780, stock: 12, seuilAlerte: 5 },
    { id: 'A03', nom: 'Sardines (boîte)', categorie: 'Conserves', prixVente: 500, prixAchat: 350, stock: 30, seuilAlerte: 10 },
    { id: 'A04', nom: 'Eau minérale 1,5 L', categorie: 'Boissons', prixVente: 500, prixAchat: 300, stock: 24, seuilAlerte: 12 },
    { id: 'A05', nom: 'Savon de toilette', categorie: 'Hygiène', prixVente: 400, prixAchat: 260, stock: 18, seuilAlerte: 6 },
    { id: 'A06', nom: 'Lait concentré sucré', categorie: 'Alimentation', prixVente: 750, prixAchat: 560, stock: 9, seuilAlerte: 6 },
  ],
};

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erreur IndexedDB'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaction IndexedDB échouée'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaction IndexedDB annulée'));
  });
}

/**
 * Ouvre caisseProDB et applique le schéma + la migration v1 -> v2
 * sans jamais effacer les données existantes.
 */
export function ouvrirDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB est indisponible sur ce navigateur.'));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction!;
      const oldVersion = event.oldVersion;

      // Version 1 : magasins principaux
      if (oldVersion < 1) {
        db.createObjectStore(STORE_PRODUITS, { keyPath: 'id' });
        const ventesStore = db.createObjectStore(STORE_VENTES, {
          keyPath: 'id',
          autoIncrement: true,
        });
        ventesStore.createIndex('par_date', 'dateHeure', { unique: false });

        const lignesStore = db.createObjectStore(STORE_LIGNES, {
          keyPath: 'id',
          autoIncrement: true,
        });
        lignesStore.createIndex('par_vente', 'venteId', { unique: false });
        lignesStore.createIndex('par_produit', 'produitId', { unique: false });

        const approStore = db.createObjectStore(STORE_APPRO, {
          keyPath: 'id',
          autoIncrement: true,
        });
        approStore.createIndex('par_produit', 'produitId', { unique: false });
      }

      // Migration v1 -> v2 : ajout du magasin parametres, index par_statut et
      // initialisation rétro-compatible de centimeAdditionnel sur les ventes existantes.
      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains(STORE_PARAMS)) {
          db.createObjectStore(STORE_PARAMS, { keyPath: 'id' });
        }

        const ventesStore = tx.objectStore(STORE_VENTES);
        if (!ventesStore.indexNames.contains('par_statut')) {
          ventesStore.createIndex('par_statut', 'statut', { unique: false });
        }
        if (!ventesStore.indexNames.contains('par_origine')) {
          ventesStore.createIndex('par_origine', 'venteOrigineId', { unique: false });
        }

        const cursorReq = ventesStore.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) return;
          const v = cursor.value as Partial<Vente>;
          const modifie =
            v.statut === undefined ||
            v.centimeAdditionnel === undefined ||
            v.tauxTva === undefined ||
            v.tauxCentimeAdditionnel === undefined;
          if (modifie) {
            cursor.update({
              ...v,
              statut: v.statut ?? 'validee',
              centimeAdditionnel: v.centimeAdditionnel ?? 0,
              tauxTva: v.tauxTva ?? TAUX_TVA_DEFAUT,
              tauxCentimeAdditionnel: v.tauxCentimeAdditionnel ?? TAUX_CENTIME_ADDITIONNEL_DEFAUT,
            });
          }
          cursor.continue();
        };

        const lignesStore = tx.objectStore(STORE_LIGNES);
        if (!lignesStore.indexNames.contains('par_produit')) {
          lignesStore.createIndex('par_produit', 'produitId', { unique: false });
        }
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Impossible d’ouvrir la base caisseProDB.'));
    request.onblocked = () =>
      reject(new Error('Base bloquée par un autre onglet. Fermez les autres onglets CAISSE PRO.'));
  });
}

async function chargerDonneesInitiales(): Promise<DonneesInitiales> {
  try {
    const res = await fetch('/data/donnees.json', { cache: 'no-cache' });
    if (!res.ok) return SEED_FALLBACK;
    const json = (await res.json()) as DonneesInitiales;
    if (!Array.isArray(json.produits) || json.produits.length === 0) return SEED_FALLBACK;
    return json;
  } catch {
    return SEED_FALLBACK;
  }
}

export interface EtatCharge {
  produits: Produit[];
  ventes: VenteComplete[];
  approvisionnements: Approvisionnement[];
  parametres: ParametresBoutique;
}

/**
 * Initialise la base uniquement lors du premier lancement (si aucun produit ni paramètre).
 * Ne recharge jamais le JSON initial à chaque démarrage.
 */
export async function initialiserEtChargerTout(): Promise<EtatCharge> {
  const db = await ouvrirDB();

  const txCheck = db.transaction([STORE_PRODUITS, STORE_PARAMS], 'readonly');
  const existingParams = await reqToPromise<ParametresBoutique | undefined>(
    txCheck.objectStore(STORE_PARAMS).get('principal'),
  );
  const existingCount = await reqToPromise<number>(txCheck.objectStore(STORE_PRODUITS).count());

  if (!existingParams && existingCount === 0) {
    const seed = await chargerDonneesInitiales();
    const txSeed = db.transaction([STORE_PRODUITS, STORE_PARAMS], 'readwrite');
    const prodStore = txSeed.objectStore(STORE_PRODUITS);
    for (const p of seed.produits) {
      prodStore.put(p);
    }
    const params: ParametresBoutique = {
      ...DEFAULT_PARAMS,
      nomBoutique: seed.boutique.nom || DEFAULT_PARAMS.nomBoutique,
      devise: seed.boutique.devise || 'FCFA',
      tva: seed.boutique.tva ?? TAUX_TVA_DEFAUT,
      centimeAdditionnel: seed.boutique.centimeAdditionnel ?? TAUX_CENTIME_ADDITIONNEL_DEFAUT,
      vendeurActif: seed.vendeurs[0] ?? 'Vendeur 1',
      vendeurs: seed.vendeurs.length > 0 ? seed.vendeurs : ['Vendeur 1', 'Vendeur 2', 'Vendeur 3'],
      dbVersion: DB_VERSION,
    };
    txSeed.objectStore(STORE_PARAMS).put(params);
    await txDone(txSeed);
  } else if (!existingParams) {
    const txParams = db.transaction([STORE_PARAMS], 'readwrite');
    txParams.objectStore(STORE_PARAMS).put(DEFAULT_PARAMS);
    await txDone(txParams);
  }

  return lireTout(db);
}

export async function lireTout(dbInstance?: IDBDatabase): Promise<EtatCharge> {
  const db = dbInstance ?? (await ouvrirDB());
  const tx = db.transaction(
    [STORE_PRODUITS, STORE_VENTES, STORE_LIGNES, STORE_APPRO, STORE_PARAMS],
    'readonly',
  );

  const [produits, ventesBrutes, lignesBrutes, approBruts, paramsRaw] = await Promise.all([
    reqToPromise<Produit[]>(tx.objectStore(STORE_PRODUITS).getAll()),
    reqToPromise<Vente[]>(tx.objectStore(STORE_VENTES).getAll()),
    reqToPromise<LigneVente[]>(tx.objectStore(STORE_LIGNES).getAll()),
    reqToPromise<Approvisionnement[]>(tx.objectStore(STORE_APPRO).getAll()),
    reqToPromise<ParametresBoutique | undefined>(tx.objectStore(STORE_PARAMS).get('principal')),
  ]);

  const lignesParVente = new Map<number, LigneVente[]>();
  for (const l of lignesBrutes) {
    const arr = lignesParVente.get(l.venteId) ?? [];
    arr.push(l);
    lignesParVente.set(l.venteId, arr);
  }

  const ventes: VenteComplete[] = ventesBrutes
    .filter((v): v is Vente & { id: number } => v.id != null)
    .map((v) => ({
      ...v,
      centimeAdditionnel: v.centimeAdditionnel ?? 0,
      statut: v.statut ?? 'validee',
      lignes: lignesParVente.get(v.id) ?? [],
    }))
    .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime() || b.id - a.id);

  produits.sort((a, b) => a.id.localeCompare(b.id));
  approBruts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || (b.id ?? 0) - (a.id ?? 0));

  const vendeursListe =
    Array.isArray(paramsRaw?.vendeurs) && paramsRaw.vendeurs.length > 0
      ? paramsRaw.vendeurs
      : [paramsRaw?.vendeurActif || 'Vendeur 1'];

  const parametres: ParametresBoutique = {
    ...DEFAULT_PARAMS,
    ...paramsRaw,
    tva: paramsRaw?.tva ?? TAUX_TVA_DEFAUT,
    centimeAdditionnel: paramsRaw?.centimeAdditionnel ?? TAUX_CENTIME_ADDITIONNEL_DEFAUT,
    vendeurs: vendeursListe,
    dbVersion: DB_VERSION,
  };

  return {
    produits,
    ventes,
    approvisionnements: approBruts,
    parametres,
  };
}

/**
 * Encaissement atomique dans une seule transaction IndexedDB :
 * recontrôle du stock réel, création vente, création lignes, décrémentation du stock.
 */
export async function encaisserVenteAtomique(
  panier: ElementPanier[],
  modePaiement: ModePaiement,
  vendeur: string,
  tauxTva = TAUX_TVA_DEFAUT,
  tauxCentime = TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  paiementInfo?: { montantRecu?: number; monnaieRendue?: number; referencePaiement?: string },
  remise?: RemisePanier | null,
): Promise<VenteComplete> {
  if (panier.length === 0) {
    throw new Error('Le panier est vide.');
  }

  const db = await ouvrirDB();
  const tx = db.transaction([STORE_PRODUITS, STORE_VENTES, STORE_LIGNES], 'readwrite');
  const prodStore = tx.objectStore(STORE_PRODUITS);
  const ventesStore = tx.objectStore(STORE_VENTES);
  const lignesStore = tx.objectStore(STORE_LIGNES);

  return new Promise<VenteComplete>((resolve, reject) => {
    let venteCreee: VenteComplete | null = null;
    let aborted = false;

    const echouer = (message: string) => {
      aborted = true;
      try {
        tx.abort();
      } catch {
        // already aborted
      }
      reject(new Error(message));
    };

    tx.oncomplete = () => {
      if (venteCreee && !aborted) resolve(venteCreee);
    };
    tx.onerror = () => {
      if (!aborted) reject(tx.error ?? new Error('Échec de la transaction d’encaissement.'));
    };
    tx.onabort = () => {
      if (!aborted) reject(new Error('Transaction annulée : aucune donnée modifiée.'));
    };

    const produitsLus = new Map<string, Produit>();
    let restants = panier.length;

    const traiterApresLecture = () => {
      let totalHT = 0;
      for (const item of panier) {
        const p = produitsLus.get(item.produitId);
        if (!p) {
          echouer(`Produit introuvable : ${item.produitId}.`);
          return;
        }
        if (!Number.isInteger(item.quantite) || item.quantite <= 0) {
          echouer(`Quantité invalide pour ${p.nom}.`);
          return;
        }
        if (item.quantite > p.stock) {
          echouer(
            `Vente refusée : stock insuffisant pour ${p.nom} (${p.id}). Disponible : ${p.stock}, demandé : ${item.quantite}.`,
          );
          return;
        }
        totalHT += Math.round(p.prixVente) * item.quantite;
      }

      const totaux = calculerTaxes(totalHT, tauxTva, tauxCentime, remise);
      const venteData: Vente = {
        dateHeure: new Date().toISOString(),
        modePaiement,
        totalHT: totaux.totalHT,
        tva: totaux.tva,
        centimeAdditionnel: totaux.centimeAdditionnel,
        totalTTC: totaux.totalTTC,
        vendeur: vendeur.trim() || 'Vendeur 1',
        statut: 'validee',
        tauxTva,
        tauxCentimeAdditionnel: tauxCentime,
        ...(totaux.remise > 0
          ? {
              totalHTBrut: totaux.totalHTBrut,
              typeRemise: remise?.type,
              valeurRemise: remise?.valeur,
              montantRemise: totaux.remise,
            }
          : {}),
        ...(modePaiement === 'especes' && paiementInfo?.montantRecu != null
          ? {
              montantRecu: Math.round(paiementInfo.montantRecu),
              monnaieRendue: Math.round(paiementInfo.monnaieRendue ?? 0),
            }
          : {}),
        ...(modePaiement === 'mobile_money' && paiementInfo?.referencePaiement?.trim()
          ? { referencePaiement: paiementInfo.referencePaiement.trim() }
          : {}),
      };

      const addVenteReq = ventesStore.add(venteData);
      addVenteReq.onsuccess = () => {
        const venteId = addVenteReq.result as number;
        const lignes: LigneVente[] = [];

        for (const item of panier) {
          const p = produitsLus.get(item.produitId)!;
          const ligne: LigneVente = {
            venteId,
            produitId: p.id,
            nomProduit: p.nom,
            quantite: item.quantite,
            prixUnitaire: Math.round(p.prixVente),
            prixAchatUnitaire: Math.round(p.prixAchat),
          };
          lignesStore.add(ligne);
          lignes.push(ligne);

          prodStore.put({
            ...p,
            stock: p.stock - item.quantite,
          });
        }

        venteCreee = {
          ...venteData,
          id: venteId,
          lignes,
        };
      };
      addVenteReq.onerror = () => echouer('Impossible d’enregistrer la vente.');
    };

    for (const item of panier) {
      const getReq = prodStore.get(item.produitId);
      getReq.onsuccess = () => {
        if (aborted) return;
        const p = getReq.result as Produit | undefined;
        if (p) produitsLus.set(p.id, p);
        restants -= 1;
        if (restants === 0) {
          traiterApresLecture();
        }
      };
      getReq.onerror = () => {
        if (!aborted) echouer(`Erreur lecture stock pour ${item.produitId}.`);
      };
    }
  });
}

/**
 * Crée une vente d'avoir (quantités et montants négatifs) et restaure le stock atomiquement.
 */
export async function creerAvoirAtomique(
  venteOrigineId: number,
  quantitesAnnulees: Record<string, number>,
  vendeur: string,
): Promise<VenteComplete> {
  const db = await ouvrirDB();
  const tx = db.transaction([STORE_PRODUITS, STORE_VENTES, STORE_LIGNES], 'readwrite');
  const prodStore = tx.objectStore(STORE_PRODUITS);
  const ventesStore = tx.objectStore(STORE_VENTES);
  const lignesStore = tx.objectStore(STORE_LIGNES);

  const [toutesVentes, toutesLignes] = await Promise.all([
    reqToPromise<Vente[]>(ventesStore.getAll()),
    reqToPromise<LigneVente[]>(lignesStore.getAll()),
  ]);

  const venteOrigine = toutesVentes.find((v) => v.id === venteOrigineId);
  if (!venteOrigine) {
    tx.abort();
    throw new Error(`Vente d’origine #${venteOrigineId} introuvable.`);
  }

  const prep = preparerAvoir(venteOrigine, quantitesAnnulees, toutesVentes, toutesLignes);
  if (!prep.valide || !prep.lignesNegatives || !prep.totauxNegatifs) {
    tx.abort();
    throw new Error(prep.erreur ?? 'Impossible de créer cet avoir.');
  }

  const venteAvoir: Vente = {
    dateHeure: new Date().toISOString(),
    modePaiement: venteOrigine.modePaiement,
    totalHT: prep.totauxNegatifs.totalHT,
    tva: prep.totauxNegatifs.tva,
    centimeAdditionnel: prep.totauxNegatifs.centimeAdditionnel,
    totalTTC: prep.totauxNegatifs.totalTTC,
    vendeur: vendeur.trim() || venteOrigine.vendeur,
    statut: 'avoir',
    venteOrigineId,
    tauxTva: venteOrigine.tauxTva ?? TAUX_TVA_DEFAUT,
    tauxCentimeAdditionnel:
      venteOrigine.tauxCentimeAdditionnel ?? TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  };

  const avoirId = (await reqToPromise(ventesStore.add(venteAvoir))) as number;
  const lignesAjoutees: LigneVente[] = [];

  for (const l of prep.lignesNegatives) {
    const ligneCompletes: LigneVente = { ...l, venteId: avoirId };
    lignesStore.add(ligneCompletes);
    lignesAjoutees.push(ligneCompletes);

    const prod = await reqToPromise<Produit | undefined>(prodStore.get(l.produitId));
    if (prod) {
      const qteRestauree = Math.abs(l.quantite);
      prodStore.put({ ...prod, stock: prod.stock + qteRestauree });
    }
  }

  await txDone(tx);
  return { ...venteAvoir, id: avoirId, lignes: lignesAjoutees };
}

/**
 * Enregistre un approvisionnement et incrémente le stock dans une transaction cohérente.
 */
export async function enregistrerApprovisionnementAtomique(
  produitId: string,
  quantite: number,
  prixAchat: number,
  fournisseur: string,
): Promise<void> {
  if (!Number.isInteger(quantite) || quantite <= 0) {
    throw new Error('La quantité reçue doit être un entier strictement positif.');
  }
  if (!Number.isFinite(prixAchat) || prixAchat < 0) {
    throw new Error('Le prix d’achat doit être un nombre positif.');
  }
  if (!fournisseur.trim()) {
    throw new Error('Le nom du fournisseur est obligatoire.');
  }

  const db = await ouvrirDB();
  const tx = db.transaction([STORE_PRODUITS, STORE_APPRO], 'readwrite');
  const prodStore = tx.objectStore(STORE_PRODUITS);
  const approStore = tx.objectStore(STORE_APPRO);

  const prod = await reqToPromise<Produit | undefined>(prodStore.get(produitId));
  if (!prod) {
    tx.abort();
    throw new Error(`Produit introuvable : ${produitId}.`);
  }

  const appro: Approvisionnement = {
    produitId,
    quantite,
    prixAchat: Math.round(prixAchat),
    date: new Date().toISOString(),
    fournisseur: fournisseur.trim(),
  };

  approStore.add(appro);
  prodStore.put({
    ...prod,
    stock: prod.stock + quantite,
    prixAchat: Math.round(prixAchat),
  });

  await txDone(tx);
}

export async function sauvegarderProduit(produit: Produit): Promise<void> {
  const id = produit.id.trim().toUpperCase();
  if (!id || !produit.nom.trim()) {
    throw new Error('Le code produit et le nom sont obligatoires.');
  }
  if (produit.prixVente < 0 || produit.prixAchat < 0) {
    throw new Error('Les prix doivent être positifs.');
  }
  if (!Number.isInteger(produit.stock) || produit.stock < 0) {
    throw new Error('Le stock doit être un entier positif ou nul.');
  }
  if (!Number.isInteger(produit.seuilAlerte) || produit.seuilAlerte < 0) {
    throw new Error('Le seuil d’alerte doit être un entier positif ou nul.');
  }

  const db = await ouvrirDB();
  const tx = db.transaction([STORE_PRODUITS], 'readwrite');
  tx.objectStore(STORE_PRODUITS).put({
    ...produit,
    id,
    nom: produit.nom.trim(),
    categorie: produit.categorie.trim() || 'Autre',
    prixVente: Math.round(produit.prixVente),
    prixAchat: Math.round(produit.prixAchat),
  });
  await txDone(tx);
}

export async function supprimerProduit(produitId: string): Promise<void> {
  const db = await ouvrirDB();
  const tx = db.transaction([STORE_PRODUITS], 'readwrite');
  tx.objectStore(STORE_PRODUITS).delete(produitId);
  await txDone(tx);
}

export async function sauvegarderParametres(params: ParametresBoutique): Promise<void> {
  const db = await ouvrirDB();
  const tx = db.transaction([STORE_PARAMS], 'readwrite');
  tx.objectStore(STORE_PARAMS).put({
    ...params,
    id: 'principal',
    dbVersion: DB_VERSION,
  });
  await txDone(tx);
}

export async function exporterSauvegardeJSON(): Promise<SauvegardeJSON> {
  const db = await ouvrirDB();
  const tx = db.transaction(
    [STORE_PRODUITS, STORE_VENTES, STORE_LIGNES, STORE_APPRO, STORE_PARAMS],
    'readonly',
  );
  const [produits, ventes, lignes_vente, approvisionnements, parametres] = await Promise.all([
    reqToPromise<Produit[]>(tx.objectStore(STORE_PRODUITS).getAll()),
    reqToPromise<Vente[]>(tx.objectStore(STORE_VENTES).getAll()),
    reqToPromise<LigneVente[]>(tx.objectStore(STORE_LIGNES).getAll()),
    reqToPromise<Approvisionnement[]>(tx.objectStore(STORE_APPRO).getAll()),
    reqToPromise<ParametresBoutique | undefined>(tx.objectStore(STORE_PARAMS).get('principal')),
  ]);

  return {
    format: 'caisse-pro-backup',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    parametres,
    produits,
    ventes,
    lignes_vente,
    approvisionnements,
  };
}

export async function importerSauvegardeJSON(rawJson: unknown): Promise<void> {
  const check = validerSauvegardeJSON(rawJson);
  if (!check.valide || !check.data) {
    throw new Error(check.erreur ?? 'Fichier de sauvegarde invalide.');
  }

  const backup = check.data;
  const db = await ouvrirDB();
  const tx = db.transaction(
    [STORE_PRODUITS, STORE_VENTES, STORE_LIGNES, STORE_APPRO, STORE_PARAMS],
    'readwrite',
  );

  for (const name of [STORE_PRODUITS, STORE_VENTES, STORE_LIGNES, STORE_APPRO]) {
    tx.objectStore(name).clear();
  }

  for (const p of backup.produits) tx.objectStore(STORE_PRODUITS).put(p);
  for (const v of backup.ventes) tx.objectStore(STORE_VENTES).put(v);
  for (const l of backup.lignes_vente) tx.objectStore(STORE_LIGNES).put(l);
  for (const a of backup.approvisionnements) tx.objectStore(STORE_APPRO).put(a);

  if (backup.parametres) {
    tx.objectStore(STORE_PARAMS).put({
      ...DEFAULT_PARAMS,
      ...backup.parametres,
      id: 'principal',
      dbVersion: DB_VERSION,
    });
  }

  await txDone(tx);
}

export async function reinitialiserDonneesDemo(): Promise<void> {
  const seed = await chargerDonneesInitiales();
  const db = await ouvrirDB();
  const tx = db.transaction(
    [STORE_PRODUITS, STORE_VENTES, STORE_LIGNES, STORE_APPRO, STORE_PARAMS],
    'readwrite',
  );

  for (const name of [STORE_PRODUITS, STORE_VENTES, STORE_LIGNES, STORE_APPRO]) {
    tx.objectStore(name).clear();
  }
  for (const p of seed.produits) {
    tx.objectStore(STORE_PRODUITS).put(p);
  }
  tx.objectStore(STORE_PARAMS).put({
    ...DEFAULT_PARAMS,
    nomBoutique: seed.boutique.nom || DEFAULT_PARAMS.nomBoutique,
    devise: seed.boutique.devise || 'FCFA',
    tva: seed.boutique.tva ?? TAUX_TVA_DEFAUT,
    centimeAdditionnel: seed.boutique.centimeAdditionnel ?? TAUX_CENTIME_ADDITIONNEL_DEFAUT,
    vendeurActif: seed.vendeurs[0] ?? 'Vendeur 1',
    vendeurs: seed.vendeurs.length > 0 ? seed.vendeurs : ['Vendeur 1', 'Vendeur 2', 'Vendeur 3'],
  });

  await txDone(tx);
}
