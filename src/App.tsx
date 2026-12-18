import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  History,
  Menu,
  Moon,
  Package,
  PackagePlus,
  ShoppingCart,
  Sun,
  WifiOff,
  X,
  AlertCircle,
} from 'lucide-react';
import { ApproView } from './components/ApproView';
import { AvoirModal } from './components/AvoirModal';
import { CaisseView } from './components/CaisseView';
import { ClotureModal } from './components/ClotureModal';
import { HistoriqueView } from './components/HistoriqueView';
import { MenuDrawer } from './components/MenuDrawer';
import logoPonteCaisse from './assets/images/pontecaisse_logo_1797633311390.jpg';
import { ProduitsView } from './components/ProduitsView';
import { StatsView } from './components/StatsView';
import { TicketModal } from './components/TicketModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  creerAvoirAtomique,
  encaisserVenteAtomique,
  enregistrerApprovisionnementAtomique,
  exporterSauvegardeJSON,
  importerSauvegardeJSON,
  initialiserEtChargerTout,
  lireTout,
  reinitialiserDonneesDemo,
  sauvegarderParametres,
  sauvegarderProduit,
  supprimerProduit,
} from './db/caisseDb';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWA';
import {
  calculerStatistiques,
  getNiveauStock,
  TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  TAUX_TVA_DEFAUT,
} from './lib/rules';
import type {
  Approvisionnement,
  ElementPanier,
  ModePaiement,
  OngletApp,
  ParametresBoutique,
  Produit,
  RemisePanier,
  VenteComplete,
} from './types/caisse';

interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

const DEFAULT_PARAMS: ParametresBoutique = {
  id: 'principal',
  nomBoutique: 'PonteCaisse - Boutique',
  devise: 'FCFA',
  tva: TAUX_TVA_DEFAUT,
  centimeAdditionnel: TAUX_CENTIME_ADDITIONNEL_DEFAUT,
  vendeurActif: 'Vendeur 1',
  vendeurs: ['Vendeur 1', 'Vendeur 2', 'Vendeur 3'],
  theme: 'clair',
  dbVersion: 2,
};

const INTRO_STORAGE_KEY = 'pontecaisse_intro_fermee';
const WELCOME_SESSION_KEY = 'pontecaisse_accueil_vu';

const ONGLETS: Array<{ id: OngletApp; label: string; icon: typeof ShoppingCart }> = [
  { id: 'caisse', label: 'Caisse', icon: ShoppingCart },
  { id: 'produits', label: 'Produits', icon: Package },
  { id: 'approvisionnements', label: 'Entrées', icon: PackagePlus },
  { id: 'historique', label: 'Historique', icon: History },
  { id: 'statistiques', label: 'Stats', icon: BarChart3 },
];

export default function App() {
  const [onglet, setOnglet] = useState<OngletApp>('caisse');
  const [chargement, setChargement] = useState(true);
  const [erreurFatale, setErreurFatale] = useState<string | null>(null);

  const [produits, setProduits] = useState<Produit[]>([]);
  const [ventes, setVentes] = useState<VenteComplete[]>([]);
  const [approvisionnements, setApprovisionnements] = useState<Approvisionnement[]>([]);
  const [parametres, setParametres] = useState<ParametresBoutique>(DEFAULT_PARAMS);

  const [panier, setPanier] = useState<ElementPanier[]>([]);
  const [encaissementEnCours, setEncaissementEnCours] = useState(false);

  const [ticketActif, setTicketActif] = useState<VenteComplete | null>(null);
  const [ventePourAvoir, setVentePourAvoir] = useState<VenteComplete | null>(null);
  const [clotureOuverte, setClotureOuverte] = useState(false);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [afficherAccueil, setAfficherAccueil] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
      return window.sessionStorage.getItem(WELCOME_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [afficherIntro, setAfficherIntro] = useState(() => {
    try {
      return window.localStorage.getItem(INTRO_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [produitApproInitial, setProduitApproInitial] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; ignore: boolean } | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const afficherToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Synchronise la classe .dark sur <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', parametres.theme === 'sombre');
  }, [parametres.theme]);

  const rafraichir = useCallback(async () => {
    const etat = await lireTout();
    setProduits(etat.produits);
    setVentes(etat.ventes);
    setApprovisionnements(etat.approvisionnements);
    setParametres(etat.parametres);
  }, []);

  useEffect(() => {
    let actif = true;
    (async () => {
      try {
        const etat = await initialiserEtChargerTout();
        if (!actif) return;
        setProduits(etat.produits);
        setVentes(etat.ventes);
        setApprovisionnements(etat.approvisionnements);
        setParametres(etat.parametres);
      } catch (err) {
        if (!actif) return;
        setErreurFatale(
          err instanceof Error ? err.message : 'Erreur d’initialisation de la base locale.',
        );
      } finally {
        if (actif) setChargement(false);
      }
    })();
    return () => {
      actif = false;
    };
  }, []);

  const nbAlertesStock = useMemo(
    () => produits.filter((p) => getNiveauStock(p) !== 'ok').length,
    [produits],
  );

  const toutesLignes = useMemo(() => ventes.flatMap((v) => v.lignes), [ventes]);
  const statsApercu = useMemo(
    () => calculerStatistiques(ventes, toutesLignes, produits),
    [ventes, toutesLignes, produits],
  );

  const handleEntrerCaisse = () => {
    setAfficherAccueil(false);
    try {
      window.sessionStorage.setItem(WELCOME_SESSION_KEY, '1');
    } catch {
      // non bloquant
    }
  };

  const handleAfficherAccueil = () => {
    setAfficherAccueil(true);
    try {
      window.sessionStorage.removeItem(WELCOME_SESSION_KEY);
    } catch {
      // non bloquant
    }
  };

  const handleFermerIntro = () => {
    setAfficherIntro(false);
    try {
      window.localStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // non bloquant
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (ticketActif || ventePourAvoir || clotureOuverte || menuOuvert || showIOSGuide) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const ignore = Boolean(
      target?.closest('input, select, textarea, button, a, table, .overflow-x-auto, [role="dialog"]'),
    );
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, ignore };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignore) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    // Exige un balayage horizontal net pour ne pas gêner le défilement vertical
    if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const index = ONGLETS.findIndex((t) => t.id === onglet);
    if (index === -1) return;
    if (dx < 0 && index < ONGLETS.length - 1) {
      setOnglet(ONGLETS[index + 1].id);
    } else if (dx > 0 && index > 0) {
      setOnglet(ONGLETS[index - 1].id);
    }
  };

  const handleBasculerTheme = async () => {
    const suivant: ParametresBoutique = {
      ...parametres,
      theme: parametres.theme === 'sombre' ? 'clair' : 'sombre',
    };
    setParametres(suivant);
    try {
      await sauvegarderParametres(suivant);
    } catch {
      // non bloquant
    }
  };

  const handleAjouter = (produitId: string) => {
    const p = produits.find((item) => item.id === produitId);
    if (!p || p.stock <= 0) {
      afficherToast('error', 'Produit indisponible ou en rupture de stock.');
      return;
    }
    setPanier((prev) => {
      const existant = prev.find((i) => i.produitId === produitId);
      if (existant) {
        if (existant.quantite + 1 > p.stock) {
          afficherToast(
            'error',
            `Stock insuffisant pour ${p.nom} (disponible : ${p.stock}).`,
          );
          return prev;
        }
        return prev.map((i) =>
          i.produitId === produitId ? { ...i, quantite: i.quantite + 1 } : i,
        );
      }
      return [...prev, { produitId, quantite: 1 }];
    });
  };

  const handleChangerQuantite = (produitId: string, quantite: number) => {
    if (quantite <= 0) {
      setPanier((prev) => prev.filter((i) => i.produitId !== produitId));
      return;
    }
    setPanier((prev) =>
      prev.map((i) => (i.produitId === produitId ? { ...i, quantite } : i)),
    );
  };

  const handleSupprimer = (produitId: string) => {
    setPanier((prev) => prev.filter((i) => i.produitId !== produitId));
  };

  const handleEncaisser = async (
    mode: ModePaiement,
    paiementInfo?: { montantRecu?: number; monnaieRendue?: number; referencePaiement?: string },
    remise?: RemisePanier | null,
  ) => {
    setEncaissementEnCours(true);
    try {
      const vente = await encaisserVenteAtomique(
        panier,
        mode,
        parametres.vendeurActif,
        parametres.tva,
        parametres.centimeAdditionnel,
        paiementInfo,
        remise,
      );
      await rafraichir();
      setPanier([]);
      setTicketActif(vente);
      afficherToast('success', `Vente #${vente.id} enregistrée (${vente.totalTTC} ${parametres.devise}).`);
    } catch (err) {
      afficherToast('error', err instanceof Error ? err.message : 'Échec de l’encaissement.');
    } finally {
      setEncaissementEnCours(false);
    }
  };

  const handleConfirmerAvoir = async (
    venteOrigineId: number,
    quantites: Record<string, number>,
  ) => {
    const avoir = await creerAvoirAtomique(venteOrigineId, quantites, parametres.vendeurActif);
    await rafraichir();
    setVentePourAvoir(null);
    setTicketActif(avoir);
    afficherToast('success', `Avoir #${avoir.id} créé et stock restauré.`);
  };

  const handleApprovisionner = async (
    produitId: string,
    quantite: number,
    prixAchat: number,
    fournisseur: string,
  ) => {
    await enregistrerApprovisionnementAtomique(produitId, quantite, prixAchat, fournisseur);
    await rafraichir();
    afficherToast('success', `Stock augmenté de +${quantite} pour ${produitId}.`);
  };

  const handleOuvrirReappro = (produitId: string) => {
    setProduitApproInitial(produitId);
    setOnglet('approvisionnements');
  };

  const handleSauvegarderProduit = async (produit: Produit) => {
    await sauvegarderProduit(produit);
    await rafraichir();
    afficherToast('success', `Produit ${produit.id.toUpperCase()} enregistré.`);
  };

  const handleSupprimerProduit = async (produitId: string) => {
    try {
      await supprimerProduit(produitId);
      setPanier((prev) => prev.filter((i) => i.produitId !== produitId));
      await rafraichir();
      afficherToast('success', `Produit ${produitId} supprimé du catalogue.`);
    } catch (err) {
      afficherToast('error', err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  const handleSauvegarderParametres = async (next: ParametresBoutique) => {
    await sauvegarderParametres(next);
    setParametres(next);
    afficherToast('success', 'Paramètres enregistrés.');
  };

  const handleExporter = async () => {
    try {
      const backup = await exporterSauvegardeJSON();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `caisse-pro-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      const nextParams: ParametresBoutique = {
        ...parametres,
        derniereSauvegarde: new Date().toISOString(),
      };
      await sauvegarderParametres(nextParams);
      setParametres(nextParams);
      afficherToast('success', 'Sauvegarde JSON téléchargée.');
    } catch (err) {
      afficherToast('error', err instanceof Error ? err.message : 'Erreur d’export JSON.');
    }
  };

  const handleImporter = async (rawJson: unknown) => {
    try {
      await importerSauvegardeJSON(rawJson);
      await rafraichir();
      setPanier([]);
      afficherToast('success', 'Sauvegarde restaurée avec succès.');
    } catch (err) {
      afficherToast('error', err instanceof Error ? err.message : 'Fichier JSON invalide.');
    }
  };

  const handleReinitialiser = async () => {
    try {
      await reinitialiserDonneesDemo();
      await rafraichir();
      setPanier([]);
      afficherToast('success', 'Données de démonstration réinitialisées.');
    } catch (err) {
      afficherToast('error', err instanceof Error ? err.message : 'Échec de réinitialisation.');
    }
  };

  if (chargement) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1F33] text-white">
        <div className="text-center">
          <div className="mx-auto mb-3 h-14 w-14 overflow-hidden rounded-2xl border border-[#C9A86A]/45 shadow-lg">
            <img
              src={logoPonteCaisse}
              alt="Logo PonteCaisse"
              referrerPolicy="no-referrer"
              className="h-full w-full scale-[1.34] object-cover"
            />
          </div>
          <p className="font-display text-lg font-extrabold tracking-wide text-[#D9BC84]">
            PonteCaisse
          </p>
          <p className="mt-1 text-xs text-white/65">Ouverture de la base locale…</p>
        </div>
      </div>
    );
  }

  if (afficherAccueil && !erreurFatale) {
    return (
      <WelcomeScreen
        nomBoutique={parametres.nomBoutique}
        onCommencer={handleEntrerCaisse}
      />
    );
  }

  if (erreurFatale) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] p-6">
        <div className="max-w-md rounded-xl border border-[var(--color-error)]/40 bg-[var(--color-surface)] p-6 text-center shadow-lg">
          <AlertCircle className="mx-auto h-8 w-8 text-[var(--color-error)]" />
          <h1 className="mt-3 text-base font-bold text-[var(--color-text)]">
            Base de données indisponible
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">{erreurFatale}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-[var(--color-text)]">
      {/* Header principal */}
      <header className="no-print header-bar sticky top-0 z-40 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 lg:gap-4 lg:px-4 lg:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none lg:gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOuvert(true)}
              aria-label="Ouvrir le menu et le tableau de bord"
              aria-expanded={menuOuvert}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20 active:scale-95 lg:h-10 lg:w-10"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[var(--color-accent)]/45 bg-[var(--color-primary)] shadow-md lg:h-10 lg:w-10">
              <img
                src={logoPonteCaisse}
                alt="Logo PonteCaisse"
                referrerPolicy="no-referrer"
                className="h-full w-full scale-[1.34] object-cover"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-[14px] font-extrabold leading-tight tracking-tight whitespace-nowrap lg:text-base">
                Ponte<span className="text-[var(--color-accent)]">Caisse</span>
              </h1>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/80">
                <label htmlFor="select-vendeur-header" className="sr-only">
                  Vendeur actif
                </label>
                <select
                  id="select-vendeur-header"
                  value={parametres.vendeurActif}
                  onChange={(e) =>
                    handleSauvegarderParametres({
                      ...parametres,
                      vendeurActif: e.target.value,
                    })
                  }
                  className="max-w-[130px] cursor-pointer truncate rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[11px] font-medium text-white transition hover:bg-white/20 focus:outline-none md:max-w-[96px] lg:max-w-[160px] lg:px-2 xl:max-w-[200px]"
                >
                  {(parametres.vendeurs && parametres.vendeurs.length > 0
                    ? parametres.vendeurs
                    : [parametres.vendeurActif]
                  ).map((v) => (
                    <option key={v} value={v} className="bg-[#0F2A44] text-white">
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Barre d'onglets supérieure (tablette & ordinateur) */}
          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-0.5 rounded-xl border border-white/10 bg-black/15 p-1 md:flex lg:gap-1"
          >
            {ONGLETS.map((tab) => {
              const Icon = tab.icon;
              const actif = onglet === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOnglet(tab.id)}
                  aria-current={actif ? 'page' : undefined}
                  className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all duration-150 lg:gap-1.5 lg:px-3.5 lg:py-2 lg:text-xs ${
                    actif
                      ? 'btn-accent'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'produits' && nbAlertesStock > 0 && (
                    <span
                      className={`ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                        actif
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'bg-[var(--color-warning-solid)] text-[#141A21]'
                      }`}
                    >
                      {nbAlertesStock}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                aria-label="Installer l’application PonteCaisse"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--color-accent)]/60 bg-[var(--color-accent)]/10 px-2.5 text-xs font-semibold text-[var(--color-accent)] transition hover:bg-[var(--color-accent)]/20 lg:h-10 xl:px-3"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Installer</span>
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                aria-label="Installer sur iPhone ou iPad"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--color-accent)]/60 bg-[var(--color-accent)]/10 px-2.5 text-xs font-semibold text-[var(--color-accent)] transition hover:bg-[var(--color-accent)]/20 lg:h-10 xl:px-3"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Installer iOS</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleBasculerTheme}
              aria-label={
                parametres.theme === 'sombre'
                  ? 'Activer le mode clair'
                  : 'Activer le mode sombre'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20 active:scale-95 lg:h-10 lg:w-10"
            >
              {parametres.theme === 'sombre' ? (
                <Sun className="h-4 w-4 text-[var(--color-accent)]" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content (swipe horizontal mobile entre onglets) */}
      <main
        className="mx-auto max-w-7xl px-4 pb-36 pt-6 md:pb-24 lg:pb-12"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {!isOnline && (
          <div className="mb-5 flex items-center gap-2.5 rounded-2xl border border-[var(--color-warning)]/35 bg-[var(--color-warning-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--color-warning)] shadow-sm">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>Mode hors ligne actif — vos ventes continuent d’être enregistrées localement.</span>
          </div>
        )}

        <div key={onglet} className="animate-view">
          {onglet === 'caisse' && (
            <CaisseView
              produits={produits}
              panier={panier}
              parametres={parametres}
              encaissementEnCours={encaissementEnCours}
              afficherIntro={afficherIntro}
              onFermerIntro={handleFermerIntro}
              onOuvrirMenu={() => setMenuOuvert(true)}
              onAjouter={handleAjouter}
              onChangerQuantite={handleChangerQuantite}
              onSupprimer={handleSupprimer}
              onViderPanier={() => setPanier([])}
              onReapprovisionner={handleOuvrirReappro}
              onEncaisser={handleEncaisser}
            />
          )}

          {onglet === 'produits' && (
            <ProduitsView
              produits={produits}
              parametres={parametres}
              onSauvegarder={handleSauvegarderProduit}
              onSupprimer={handleSupprimerProduit}
              onReapprovisionner={handleOuvrirReappro}
            />
          )}

          {onglet === 'approvisionnements' && (
            <ApproView
              produits={produits}
              approvisionnements={approvisionnements}
              parametres={parametres}
              produitInitialId={produitApproInitial}
              onApprovisionner={handleApprovisionner}
            />
          )}

          {onglet === 'historique' && (
            <HistoriqueView
              ventes={ventes}
              parametres={parametres}
              onVoirTicket={(v) => setTicketActif(v)}
              onOuvrirAvoir={(v) => setVentePourAvoir(v)}
              onOuvrirCloture={() => setClotureOuverte(true)}
            />
          )}

          {onglet === 'statistiques' && (
            <StatsView
              ventes={ventes}
              produits={produits}
              parametres={parametres}
              onSauvegarderParametres={handleSauvegarderParametres}
              onExporter={handleExporter}
              onImporter={handleImporter}
              onReinitialiser={handleReinitialiser}
              onOuvrirCloture={() => setClotureOuverte(true)}
            />
          )}
        </div>
      </main>

      {/* Mobile bottom tab navigation */}
      <nav
        aria-label="Navigation mobile"
        className="no-print pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[var(--color-border)] bg-[var(--color-surface)]/90 backdrop-blur-md md:hidden"
      >
        {ONGLETS.map((tab) => {
          const Icon = tab.icon;
          const actif = onglet === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOnglet(tab.id)}
              aria-current={actif ? 'page' : undefined}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 pt-1 text-[10px] font-semibold transition-colors ${
                actif
                  ? 'text-[var(--color-primary)] dark:text-[var(--color-accent)]'
                  : 'text-[var(--color-text-muted)]'
              }`}
            >
              {actif && (
                <span className="absolute top-0 h-[2.5px] w-7 rounded-b-full bg-[var(--color-accent)]" />
              )}
              <Icon className="h-[19px] w-[19px]" strokeWidth={actif ? 2.4 : 1.9} />
              <span>{tab.label}</span>
              {tab.id === 'produits' && nbAlertesStock > 0 && (
                <span className="absolute right-2.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-warning-solid)] px-1 text-[9px] font-bold tabular-nums text-[#141A21]">
                  {nbAlertesStock}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {ticketActif && (
        <TicketModal
          vente={ticketActif}
          parametres={parametres}
          produits={produits}
          onClose={() => setTicketActif(null)}
        />
      )}

      {ventePourAvoir && (
        <AvoirModal
          venteOrigine={ventePourAvoir}
          toutesVentes={ventes}
          toutesLignes={toutesLignes}
          produits={produits}
          parametres={parametres}
          onConfirm={handleConfirmerAvoir}
          onClose={() => setVentePourAvoir(null)}
        />
      )}

      {clotureOuverte && (
        <ClotureModal
          ventes={ventes}
          parametres={parametres}
          onClose={() => setClotureOuverte(false)}
        />
      )}

      <MenuDrawer
        ouvert={menuOuvert}
        ongletActif={onglet}
        nomBoutique={parametres.nomBoutique}
        vendeurActif={parametres.vendeurActif}
        devise={parametres.devise}
        caTTCJour={statsApercu.caTTCJour}
        nbVentesJour={statsApercu.nbVentesJour}
        nbAlertesStock={nbAlertesStock}
        themeSombre={parametres.theme === 'sombre'}
        peutInstaller={!isInstalled && (isInstallable || isIOS)}
        onNaviguer={(next) => setOnglet(next)}
        onOuvrirCloture={() => setClotureOuverte(true)}
        onAfficherAccueil={handleAfficherAccueil}
        onBasculerTheme={handleBasculerTheme}
        onInstaller={() => {
          if (isInstallable) {
            install();
          } else if (isIOS) {
            setShowIOSGuide(true);
          }
        }}
        onFermer={() => setMenuOuvert(false)}
      />

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal w-full max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <h2 className="text-base font-bold text-[var(--color-text)]">
              Installer sur iPhone / iPad
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-text-muted)]">
              1. Touchez le bouton <strong className="text-[var(--color-text)]">Partager</strong> dans Safari.
              <br />
              2. Choisissez <strong className="text-[var(--color-text)]">Sur l’écran d’accueil</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-primary mt-5 min-h-[42px] w-full rounded-xl text-xs font-semibold"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print animate-toast fixed bottom-36 left-4 right-4 z-50 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-semibold shadow-xl md:bottom-auto md:left-auto md:right-5 md:top-20 md:max-w-sm ${
            toast.type === 'success'
              ? 'bg-[#15803D] text-white'
              : 'bg-[#B91C1C] text-white'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fermer le message"
            className="rounded-lg p-1 opacity-80 transition hover:bg-white/15 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
