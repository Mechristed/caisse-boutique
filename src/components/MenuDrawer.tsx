import { useEffect } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarCheck,
  Download,
  History,
  Home,
  Moon,
  Package,
  PackagePlus,
  ShoppingCart,
  Sun,
  X,
} from 'lucide-react';
import logoPonteCaisse from '../assets/images/pontecaisse_logo_1797633311390.jpg';
import { formaterFCFA } from '../lib/utils';
import type { OngletApp } from '../types/caisse';

interface MenuDrawerProps {
  ouvert: boolean;
  ongletActif: OngletApp;
  nomBoutique: string;
  vendeurActif: string;
  devise: string;
  caTTCJour: number;
  nbVentesJour: number;
  nbAlertesStock: number;
  themeSombre: boolean;
  peutInstaller: boolean;
  onNaviguer: (onglet: OngletApp) => void;
  onOuvrirCloture: () => void;
  onAfficherAccueil?: () => void;
  onBasculerTheme: () => void;
  onInstaller?: () => void;
  onFermer: () => void;
}

const ITEMS: Array<{
  id: OngletApp;
  label: string;
  description: string;
  icon: typeof ShoppingCart;
}> = [
  {
    id: 'caisse',
    label: 'Caisse',
    description: 'Vendre des articles et encaisser',
    icon: ShoppingCart,
  },
  {
    id: 'produits',
    label: 'Produits',
    description: 'Catalogue, prix HT et alertes de stock',
    icon: Package,
  },
  {
    id: 'approvisionnements',
    label: 'Entrées de stock',
    description: 'Achats fournisseurs et ajout de stock',
    icon: PackagePlus,
  },
  {
    id: 'historique',
    label: 'Historique',
    description: 'Tickets, factures, avoirs et export CSV',
    icon: History,
  },
  {
    id: 'statistiques',
    label: 'Statistiques',
    description: 'Tableau de bord, vendeurs et sauvegardes',
    icon: BarChart3,
  },
];

export function MenuDrawer({
  ouvert,
  ongletActif,
  nomBoutique,
  vendeurActif,
  devise,
  caTTCJour,
  nbVentesJour,
  nbAlertesStock,
  themeSombre,
  peutInstaller,
  onNaviguer,
  onOuvrirCloture,
  onAfficherAccueil,
  onBasculerTheme,
  onInstaller,
  onFermer,
}: MenuDrawerProps) {
  useEffect(() => {
    if (!ouvert) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFermer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ouvert, onFermer]);

  if (!ouvert) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Menu et tableau de bord"
      onClick={onFermer}
    >
      <aside
        className="animate-drawer flex h-full w-[min(320px,86vw)] flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête */}
        <div className="header-bar flex items-center justify-between px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#C9A86A]/40">
              <img
                src={logoPonteCaisse}
                alt="Logo PonteCaisse"
                referrerPolicy="no-referrer"
                className="h-full w-full scale-[1.34] object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold leading-tight tracking-tight">
                Ponte<span className="text-[var(--color-accent)]">Caisse</span>
              </p>
              <p className="truncate text-[11px] text-white/75">
                {nomBoutique} · {vendeurActif}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Mini tableau de bord du jour */}
          <section aria-label="Aperçu du jour" className="space-y-2.5">
            <h2 className="px-1 text-xs font-semibold text-[var(--color-text-muted)]">
              Tableau de bord du jour
            </h2>
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Chiffre d’affaires TTC
              </p>
              <p className="mt-0.5 font-display text-xl font-extrabold tabular-nums text-[var(--color-primary)] dark:text-[var(--color-accent)]">
                {formaterFCFA(caTTCJour, devise)}
              </p>
              <div className="mt-2.5 flex items-center justify-between border-t border-[var(--color-border)] pt-2 text-[11px]">
                <span className="font-medium text-[var(--color-text-muted)] tabular-nums">
                  {nbVentesJour} vente{nbVentesJour > 1 ? 's' : ''}
                </span>
                {nbAlertesStock > 0 ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-warning)]">
                    <AlertTriangle className="h-3 w-3" />
                    {nbAlertesStock} alerte{nbAlertesStock > 1 ? 's' : ''} stock
                  </span>
                ) : (
                  <span className="font-semibold text-[var(--color-success)]">Stocks OK</span>
                )}
              </div>
            </div>
          </section>

          {/* Navigation complète */}
          <nav aria-label="Menu principal" className="space-y-1">
            <p className="mb-2 px-1 text-xs font-semibold text-[var(--color-text-muted)]">
              Navigation
            </p>
            {ITEMS.map((item) => {
              const Icon = item.icon;
              const actif = ongletActif === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNaviguer(item.id);
                    onFermer();
                  }}
                  aria-current={actif ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    actif
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-primary)] dark:text-[var(--color-accent)]'
                      : 'text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      actif
                        ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                        : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                      <span>{item.label}</span>
                      {item.id === 'produits' && nbAlertesStock > 0 && (
                        <span className="rounded-full bg-[var(--color-warning-solid)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#141A21]">
                          {nbAlertesStock}
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--color-text-muted)]">
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Raccourcis */}
          <section className="space-y-1.5 border-t border-[var(--color-border)] pt-4">
            <button
              type="button"
              onClick={() => {
                onOuvrirCloture();
                onFermer();
              }}
              className="btn-accent flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold"
            >
              <CalendarCheck className="h-4 w-4" />
              Clôture du jour (Rapport Z)
            </button>

            {onAfficherAccueil && (
              <button
                type="button"
                onClick={() => {
                  onAfficherAccueil();
                  onFermer();
                }}
                className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface-subtle)]"
              >
                <Home className="h-4 w-4 text-[var(--color-text-muted)]" />
                Écran d’accueil
              </button>
            )}

            <button
              type="button"
              onClick={onBasculerTheme}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface-subtle)]"
            >
              {themeSombre ? (
                <Sun className="h-4 w-4 text-[var(--color-accent)]" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--color-text-muted)]" />
              )}
              {themeSombre ? 'Passer en mode clair' : 'Passer en mode sombre'}
            </button>

            {peutInstaller && onInstaller && (
              <button
                type="button"
                onClick={() => {
                  onInstaller();
                  onFermer();
                }}
                className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--color-accent)] transition hover:bg-[var(--color-accent-soft)]"
              >
                <Download className="h-4 w-4" />
                Installer l’application
              </button>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
