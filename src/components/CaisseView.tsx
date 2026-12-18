import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  ChevronDown,
  Minus,
  PackagePlus,
  Plus,
  Search,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { calculerMonnaieRendue, calculerTotauxPanier, getNiveauStock } from '../lib/rules';
import { formaterFCFA } from '../lib/utils';
import type {
  ElementPanier,
  ModePaiement,
  ParametresBoutique,
  Produit,
  RemisePanier,
  TypeRemise,
} from '../types/caisse';

interface CaisseViewProps {
  produits: Produit[];
  panier: ElementPanier[];
  parametres: ParametresBoutique;
  encaissementEnCours: boolean;
  afficherIntro?: boolean;
  onFermerIntro?: () => void;
  onOuvrirMenu?: () => void;
  onAjouter: (produitId: string) => void;
  onChangerQuantite: (produitId: string, quantite: number) => void;
  onSupprimer: (produitId: string) => void;
  onViderPanier: () => void;
  onReapprovisionner: (produitId: string) => void;
  onEncaisser: (
    mode: ModePaiement,
    paiementInfo?: { montantRecu?: number; monnaieRendue?: number; referencePaiement?: string },
    remise?: RemisePanier | null,
  ) => Promise<void>;
}

export function CaisseView({
  produits,
  panier,
  parametres,
  encaissementEnCours,
  afficherIntro = false,
  onFermerIntro,
  onOuvrirMenu,
  onAjouter,
  onChangerQuantite,
  onSupprimer,
  onViderPanier,
  onReapprovisionner,
  onEncaisser,
}: CaisseViewProps) {
  const [recherche, setRecherche] = useState('');
  const [categorie, setCategorie] = useState('Toutes');
  const [modePaiement, setModePaiement] = useState<ModePaiement>('especes');
  const [montantRecuStr, setMontantRecuStr] = useState('');
  const [referenceMomoStr, setReferenceMomoStr] = useState('');
  const [typeRemise, setTypeRemise] = useState<TypeRemise>('pct');
  const [valeurRemiseStr, setValeurRemiseStr] = useState('');
  const [panierMobileOuvert, setPanierMobileOuvert] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(produits.map((p) => p.categorie));
    return ['Toutes', ...Array.from(set).sort()];
  }, [produits]);

  const produitsFiltres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return produits.filter((p) => {
      if (categorie !== 'Toutes' && p.categorie !== categorie) return false;
      if (!q) return true;
      return p.nom.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
    });
  }, [produits, recherche, categorie]);

  const mapProduits = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const mapPanier = useMemo(() => new Map(panier.map((i) => [i.produitId, i.quantite])), [panier]);

  const remiseActive: RemisePanier | null = useMemo(() => {
    const val = Number(valeurRemiseStr);
    if (!valeurRemiseStr.trim() || !Number.isFinite(val) || val <= 0) return null;
    return { type: typeRemise, valeur: val };
  }, [typeRemise, valeurRemiseStr]);

  const totaux = useMemo(
    () =>
      calculerTotauxPanier(
        panier,
        produits,
        parametres.tva,
        parametres.centimeAdditionnel,
        remiseActive,
      ),
    [panier, produits, parametres.tva, parametres.centimeAdditionnel, remiseActive],
  );

  const totalArticles = panier.reduce((sum, i) => sum + i.quantite, 0);

  const montantRecuNum = montantRecuStr.trim() === '' ? null : Number(montantRecuStr);
  const monnaie =
    modePaiement === 'especes' && montantRecuNum != null && !Number.isNaN(montantRecuNum)
      ? calculerMonnaieRendue(totaux.totalTTC, montantRecuNum)
      : null;

  const cashInsuffisant =
    modePaiement === 'especes' && monnaie !== null && !monnaie.suffisant;

  const handlePayer = async () => {
    const info =
      modePaiement === 'especes' && montantRecuNum != null && monnaie?.suffisant
        ? { montantRecu: montantRecuNum, monnaieRendue: monnaie.monnaieRendue }
        : modePaiement === 'mobile_money' && referenceMomoStr.trim()
          ? { referencePaiement: referenceMomoStr.trim() }
          : undefined;
    await onEncaisser(modePaiement, info, remiseActive);
    setMontantRecuStr('');
    setReferenceMomoStr('');
    setValeurRemiseStr('');
    setPanierMobileOuvert(false);
  };

  const renderPanierContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <h2 className="text-[15px] font-bold tracking-tight text-[var(--color-text)]">
            Panier <span className="font-mono text-xs font-semibold text-[var(--color-text-muted)]">({totalArticles})</span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {panier.length > 0 && (
            <button
              type="button"
              onClick={onViderPanier}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-[var(--color-error)] transition hover:bg-[var(--color-error-bg)]"
            >
              Vider
            </button>
          )}
          <button
            type="button"
            onClick={() => setPanierMobileOuvert(false)}
            aria-label="Fermer le panier"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3.5">
        {panier.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg)]/50 px-6 text-center text-sm text-[var(--color-text-muted)]">
            <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]">
              <ShoppingBag className="h-5 w-5 opacity-70" />
            </div>
            <p className="font-semibold text-[var(--color-text)]">Panier vide</p>
            <p className="mt-1 text-xs leading-relaxed">
              Touchez un article dans le catalogue pour préparer la vente.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {panier.map((item) => {
              const p = mapProduits.get(item.produitId);
              if (!p) return null;
              const depassement = item.quantite > p.stock;
              return (
                <li
                  key={item.produitId}
                  className={`rounded-xl border p-3 transition-colors ${
                    depassement
                      ? 'border-[var(--color-error)]/60 bg-[var(--color-error-bg)]'
                      : 'border-[var(--color-border)] bg-[var(--color-bg)]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--color-text)]">
                        {p.nom}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        <span className="font-mono font-medium">{p.id}</span> · {formaterFCFA(p.prixVente, parametres.devise)} HT
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSupprimer(item.produitId)}
                      aria-label={`Supprimer ${p.nom} du panier`}
                      className="rounded-lg p-1.5 text-[var(--color-text-muted)] transition hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5">
                      <button
                        type="button"
                        onClick={() => onChangerQuantite(item.produitId, item.quantite - 1)}
                        aria-label={`Diminuer quantité de ${p.nom}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-text)] transition hover:bg-[var(--color-surface-subtle)] active:scale-95"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <label htmlFor={`panier-qty-${item.produitId}`} className="sr-only">
                        Quantité pour {p.nom}
                      </label>
                      <input
                        id={`panier-qty-${item.produitId}`}
                        type="number"
                        min={1}
                        step={1}
                        value={item.quantite}
                        onChange={(e) => {
                          const val = Math.floor(Number(e.target.value));
                          if (val >= 1) onChangerQuantite(item.produitId, val);
                        }}
                        className="h-8 w-12 bg-transparent text-center font-mono text-sm font-bold tabular-nums text-[var(--color-text)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onChangerQuantite(item.produitId, item.quantite + 1)}
                        aria-label={`Augmenter quantité de ${p.nom}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-text)] transition hover:bg-[var(--color-surface-subtle)] active:scale-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums text-[var(--color-text)]">
                      {formaterFCFA(item.quantite * p.prixVente, parametres.devise)}
                    </span>
                  </div>

                  {depassement && (
                    <p className="mt-2 text-[11px] font-semibold text-[var(--color-error)]">
                      Stock insuffisant (disponible : {p.stock})
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
        {panier.length > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
            <label htmlFor="remise-valeur" className="text-xs font-semibold text-[var(--color-text-muted)]">
              Remise
            </label>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setTypeRemise('pct')}
                  aria-pressed={typeRemise === 'pct'}
                  className={`rounded-md px-2 py-0.5 transition ${
                    typeRemise === 'pct'
                      ? 'bg-[var(--color-primary)] text-white shadow-xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => setTypeRemise('fcfa')}
                  aria-pressed={typeRemise === 'fcfa'}
                  className={`rounded-md px-2 py-0.5 transition ${
                    typeRemise === 'fcfa'
                      ? 'bg-[var(--color-primary)] text-white shadow-xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  FCFA
                </button>
              </div>
              <input
                id="remise-valeur"
                type="number"
                min={0}
                max={typeRemise === 'pct' ? 100 : undefined}
                value={valeurRemiseStr}
                onChange={(e) => setValeurRemiseStr(e.target.value)}
                placeholder="0"
                className="field-input w-20 rounded-lg px-2 py-1 text-right font-mono text-xs font-bold tabular-nums"
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5 rounded-xl bg-[var(--color-surface)]/70 p-3 text-xs border border-[var(--color-border)]/70">
          {totaux.remise > 0 && (
            <>
              <div className="flex justify-between text-[var(--color-text-muted)]">
                <span>Sous-total HT brut</span>
                <span className="font-mono tabular-nums text-[var(--color-text)]">
                  {formaterFCFA(totaux.totalHTBrut, parametres.devise)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--color-error)]">
                <span>
                  Remise ({typeRemise === 'pct' ? `${valeurRemiseStr} %` : 'fixe'})
                </span>
                <span className="font-mono font-semibold tabular-nums" data-testid="cart-remise">
                  -{formaterFCFA(totaux.remise, parametres.devise)}
                </span>
              </div>
            </>
          )}
          <div className="flex justify-between text-[var(--color-text-muted)]">
            <span>{totaux.remise > 0 ? 'Total HT net' : 'Sous-total HT'}</span>
            <span className="font-mono font-semibold text-[var(--color-text)] tabular-nums" data-testid="cart-ht">
              {formaterFCFA(totaux.totalHT, parametres.devise)}
            </span>
          </div>
          <div className="flex justify-between text-[var(--color-text-muted)]">
            <span>TVA ({parametres.tva} %)</span>
            <span className="font-mono tabular-nums text-[var(--color-text)]" data-testid="cart-tva">
              {formaterFCFA(totaux.tva, parametres.devise)}
            </span>
          </div>
          <div className="flex justify-between text-[var(--color-text-muted)]">
            <span>Centime add. ({parametres.centimeAdditionnel} % TVA)</span>
            <span className="font-mono tabular-nums text-[var(--color-text)]" data-testid="cart-cac">
              {formaterFCFA(totaux.centimeAdditionnel, parametres.devise)}
            </span>
          </div>
          <div className="flex items-baseline justify-between border-t border-[var(--color-border)] pt-2.5">
            <span className="font-display text-sm font-bold text-[var(--color-text)]">Total TTC</span>
            <span
              className="font-display text-[22px] font-extrabold tracking-tight tabular-nums text-[var(--color-primary)] dark:text-[var(--color-accent)]"
              data-testid="cart-ttc"
            >
              {formaterFCFA(totaux.totalTTC, parametres.devise)}
            </span>
          </div>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
            Mode de paiement
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setModePaiement('especes')}
              aria-pressed={modePaiement === 'especes'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition active:scale-[0.98] ${
                modePaiement === 'especes'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-sm'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
              }`}
            >
              <Banknote className="h-4 w-4" />
              Espèces
            </button>
            <button
              type="button"
              onClick={() => setModePaiement('mobile_money')}
              aria-pressed={modePaiement === 'mobile_money'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition active:scale-[0.98] ${
                modePaiement === 'mobile_money'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-sm'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              Mobile Money
            </button>
          </div>
        </fieldset>

        {modePaiement === 'especes' && panier.length > 0 && (
          <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="montant-recu-especes" className="text-xs font-semibold text-[var(--color-text-muted)]">
                Reçu ({parametres.devise})
              </label>
              <input
                id="montant-recu-especes"
                type="number"
                min={0}
                step={100}
                value={montantRecuStr}
                onChange={(e) => setMontantRecuStr(e.target.value)}
                placeholder={String(totaux.totalTTC)}
                className="field-input w-28 rounded-lg px-2.5 py-1.5 text-right font-mono text-sm font-bold tabular-nums"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMontantRecuStr(String(totaux.totalTTC))}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-text)] transition hover:border-[var(--color-accent)] active:scale-95"
              >
                Exact
              </button>
              {[5000, 10000, 15000, 20000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setMontantRecuStr(String(val))}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[var(--color-text-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-text)] active:scale-95"
                >
                  {val / 1000}k
                </button>
              ))}
            </div>
            {monnaie && (
              <div
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                  monnaie.suffisant
                    ? 'bg-[var(--color-success-bg)] text-[var(--color-success)]'
                    : 'bg-[var(--color-error-bg)] text-[var(--color-error)]'
                }`}
              >
                <span>{monnaie.suffisant ? 'Monnaie à rendre' : 'Manque'}</span>
                <span className="font-mono tabular-nums" data-testid="cart-change">
                  {formaterFCFA(
                    monnaie.suffisant ? monnaie.monnaieRendue : monnaie.manque,
                    parametres.devise,
                  )}
                </span>
              </div>
            )}
          </div>
        )}

        {modePaiement === 'mobile_money' && panier.length > 0 && (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
            <label
              htmlFor="ref-mobile-money"
              className="block text-xs font-semibold text-[var(--color-text-muted)]"
            >
              Réf. / N° Mobile Money (optionnel)
            </label>
            <input
              id="ref-mobile-money"
              type="text"
              value={referenceMomoStr}
              onChange={(e) => setReferenceMomoStr(e.target.value)}
              placeholder="ex. 06 123 45 67 ou ID transaction"
              className="field-input mt-1.5 w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>
        )}

        <button
          type="button"
          disabled={panier.length === 0 || encaissementEnCours || cashInsuffisant}
          onClick={handlePayer}
          className="btn-accent flex min-h-[50px] w-full items-center justify-center rounded-xl px-4 font-display text-sm font-extrabold tracking-tight disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
        >
          {encaissementEnCours
            ? 'Encaissement…'
            : `Payer ${formaterFCFA(totaux.totalTTC, parametres.devise)}`}
        </button>
      </div>
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <section aria-label="Catalogue produits" className="space-y-4">
        {afficherIntro && (
          <div className="shadow-card flex items-start justify-between gap-3 rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--color-surface)] px-4 py-3 text-xs">
            <div className="min-w-0 space-y-1">
              <p className="font-display text-sm font-bold text-[var(--color-primary)] dark:text-[var(--color-accent)]">
                Bienvenue sur {parametres.nomBoutique}
              </p>
              <p className="leading-relaxed text-[var(--color-text-muted)]">
                Ajoutez les articles au panier pour vendre, gérez vos achats fournisseurs dans{' '}
                <strong className="text-[var(--color-text)]">Entrées</strong>, et consultez vos
                rapports dans <strong className="text-[var(--color-text)]">Stats</strong>.{' '}
                <span className="md:hidden">
                  Glissez le doigt gauche/droite pour changer d’onglet, ou ouvrez le menu{' '}
                  {onOuvrirMenu ? (
                    <button
                      type="button"
                      onClick={onOuvrirMenu}
                      className="font-bold text-[var(--color-accent)] underline"
                    >
                      ☰
                    </button>
                  ) : (
                    <strong>☰</strong>
                  )}
                  .
                </span>
                <span className="hidden md:inline">
                  Ouvrez le menu{' '}
                  {onOuvrirMenu ? (
                    <button
                      type="button"
                      onClick={onOuvrirMenu}
                      className="font-bold text-[var(--color-accent)] underline"
                    >
                      ☰ Tableau de bord
                    </button>
                  ) : (
                    <strong>☰</strong>
                  )}{' '}
                  en haut à gauche pour un accès rapide.
                </span>
              </p>
            </div>
            {onFermerIntro && (
              <button
                type="button"
                onClick={onFermerIntro}
                aria-label="Masquer le message de bienvenue"
                className="shrink-0 rounded-lg p-1 text-[var(--color-text-muted)] transition hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
            <label htmlFor="recherche-catalogue" className="sr-only">
              Rechercher un produit par nom ou code
            </label>
            <input
              id="recherche-catalogue"
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher par code (A01) ou nom…"
              className="field-input w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm placeholder:text-[var(--color-text-muted)] shadow-card"
            />
          </div>
          <label htmlFor="filtre-categorie" className="sr-only">
            Filtrer par catégorie
          </label>
          <div className="relative shrink-0">
            <select
              id="filtre-categorie"
              value={categorie}
              onChange={(e) => setCategorie(e.target.value)}
              className="field-input shadow-card w-full appearance-none rounded-2xl py-2.5 pl-4 pr-10 text-sm font-medium sm:min-w-[150px]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          </div>
        </div>

        {produitsFiltres.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
            Aucun produit ne correspond à « {recherche} ».
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {produitsFiltres.map((p) => {
              const niveau = getNiveauStock(p);
              const qtePanier = mapPanier.get(p.id) ?? 0;
              const enRupture = niveau === 'rupture';

              return (
                <article
                  key={p.id}
                  data-rupture={enRupture ? 'true' : undefined}
                  className={`product-card flex flex-col justify-between rounded-2xl border bg-[var(--color-surface)] p-4 ${
                    enRupture
                      ? 'border-[var(--color-error)]/40 opacity-75'
                      : niveau === 'faible'
                        ? 'border-[var(--color-warning-solid)]/55'
                        : 'border-[var(--color-border)] hover:border-[var(--color-accent)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
                      <span className="font-mono font-semibold tracking-wide">{p.id}</span>
                      <span>{p.categorie}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-[15px] font-bold leading-snug text-[var(--color-text)]">
                      {p.nom}
                    </h3>
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="font-display text-xl font-extrabold tracking-tight tabular-nums text-[var(--color-primary)] dark:text-[var(--color-text)]">
                        {formaterFCFA(p.prixVente, parametres.devise)}{' '}
                        <span className="font-sans text-[11px] font-medium text-[var(--color-text-muted)]">
                          HT
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)]/80 pt-3">
                    <div className="flex flex-col items-start gap-1 text-xs font-semibold">
                      {niveau === 'rupture' ? (
                        <span className="flex items-center gap-1 text-[var(--color-error)]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Rupture
                        </span>
                      ) : niveau === 'faible' ? (
                        <span className="flex items-center gap-1 text-[var(--color-warning)]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Stock : <span className="font-mono tabular-nums">{p.stock}</span>
                        </span>
                      ) : (
                        <span className="text-[var(--color-success)]">
                          Stock : <span className="font-mono tabular-nums">{p.stock}</span>
                        </span>
                      )}
                      {niveau !== 'ok' && (
                        <button
                          type="button"
                          onClick={() => onReapprovisionner(p.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--color-accent)] transition hover:underline"
                        >
                          <PackagePlus className="h-3 w-3" />
                          Réapprovisionner
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={enRupture}
                      onClick={() => onAjouter(p.id)}
                      aria-label={`Ajouter ${p.nom} au panier`}
                      className={`inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${
                        qtePanier > 0 ? 'btn-accent' : 'btn-primary'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {qtePanier > 0 ? `Ajouter (${qtePanier})` : 'Ajouter'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Desktop sticky cart */}
      <aside
        aria-label="Panier de caisse"
        className="shadow-card sticky top-[82px] hidden h-[calc(100vh-106px)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] lg:block"
      >
        {renderPanierContent()}
      </aside>

      {/* Mobile sticky checkout summary bar */}
      <div className="fixed bottom-[calc(54px+max(0.35rem,env(safe-area-inset-bottom)))] left-0 right-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)]/92 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setPanierMobileOuvert(true)}
          className="btn-accent flex min-h-[48px] w-full items-center justify-between rounded-xl px-4 font-display text-sm font-bold"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" />
            Voir panier ({totalArticles})
          </span>
          <span className="font-mono tabular-nums">
            {formaterFCFA(totaux.totalTTC, parametres.devise)} TTC
          </span>
        </button>
      </div>

      {/* Mobile cart modal drawer */}
      {panierMobileOuvert && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/55 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Panier mobile"
        >
          <div className="animate-sheet flex h-[86vh] flex-col overflow-hidden rounded-t-3xl bg-[var(--color-surface)] shadow-2xl">
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-[var(--color-border-strong)]" />
            </div>
            <div className="min-h-0 flex-1">{renderPanierContent()}</div>
          </div>
        </div>
      )}
    </div>
  );
}
