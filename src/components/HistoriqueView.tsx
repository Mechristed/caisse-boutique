import { useMemo, useState } from 'react';
import { CalendarCheck, FileSpreadsheet, Receipt, RotateCcw, Search } from 'lucide-react';
import {
  calculerQuantitesRestantesAnnulables,
  estDansSemaineLocale,
  estMemeJourLocal,
  genererCsvVentes,
} from '../lib/rules';
import { formaterDateHeure, formaterFCFA, libelleModePaiement } from '../lib/utils';
import type { ParametresBoutique, VenteComplete } from '../types/caisse';

interface HistoriqueViewProps {
  ventes: VenteComplete[];
  parametres: ParametresBoutique;
  onVoirTicket: (vente: VenteComplete) => void;
  onOuvrirAvoir: (vente: VenteComplete) => void;
  onOuvrirCloture: () => void;
}

export function HistoriqueView({
  ventes,
  parametres,
  onVoirTicket,
  onOuvrirAvoir,
  onOuvrirCloture,
}: HistoriqueViewProps) {
  const [filtre, setFiltre] = useState<'tous' | 'validee' | 'avoir'>('tous');
  const [periode, setPeriode] = useState<'tous' | 'jour' | 'semaine'>('tous');
  const [recherche, setRecherche] = useState('');

  const toutesLignes = useMemo(() => ventes.flatMap((v) => v.lignes), [ventes]);

  const ventesFiltrees = useMemo(() => {
    const q = recherche.trim().toLowerCase().replace(/^#/, '');
    const maintenant = new Date();

    return ventes.filter((v) => {
      if (filtre !== 'tous' && v.statut !== filtre) return false;
      if (periode === 'jour' && !estMemeJourLocal(v.dateHeure, maintenant)) return false;
      if (periode === 'semaine' && !estDansSemaineLocale(v.dateHeure, maintenant)) return false;
      if (!q) return true;

      if (String(v.id) === q || `#${v.id}`.includes(q) || String(v.id).includes(q)) return true;
      if (v.vendeur.toLowerCase().includes(q)) return true;
      return v.lignes.some(
        (l) =>
          l.produitId.toLowerCase().includes(q) ||
          (l.nomProduit ?? '').toLowerCase().includes(q),
      );
    });
  }, [ventes, filtre, periode, recherche]);

  const handleExporterCsv = () => {
    const csv = genererCsvVentes(ventesFiltrees);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pontecaisse-ventes-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--color-text)]">Historique des ventes</h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Recherchez par numéro de ticket, vendeur ou produit. Les ventes validées sont immuables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={ventesFiltrees.length === 0}
            onClick={handleExporterCsv}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-xs font-semibold text-[var(--color-text)] shadow-xs transition hover:border-[var(--color-accent)] active:scale-[0.98] disabled:opacity-45"
          >
            <FileSpreadsheet className="h-4 w-4 text-[var(--color-success)]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onOuvrirCloture}
            className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold"
          >
            <CalendarCheck className="h-4 w-4" />
            Clôture du jour
          </button>
        </div>
      </div>

      {/* Barre de recherche & filtres */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <label htmlFor="recherche-ticket" className="sr-only">
            Rechercher par numéro de ticket, vendeur ou produit
          </label>
          <input
            id="recherche-ticket"
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="N° de ticket (ex. 1), vendeur ou produit…"
            className="field-input shadow-card w-full rounded-2xl py-2.5 pl-9 pr-4 text-sm placeholder:text-[var(--color-text-muted)]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filtrer par période"
            value={periode}
            onChange={(e) => setPeriode(e.target.value as 'tous' | 'jour' | 'semaine')}
            className="field-input shadow-card rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="tous">Toutes dates</option>
            <option value="jour">Aujourd’hui</option>
            <option value="semaine">Cette semaine</option>
          </select>

          <div className="shadow-card flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            {([
              ['tous', 'Tout'],
              ['validee', 'Ventes'],
              ['avoir', 'Avoirs'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFiltre(key)}
                aria-pressed={filtre === key}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filtre === key
                    ? 'bg-[var(--color-primary)] text-white shadow-xs'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {ventesFiltrees.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
          Aucune opération trouvée.
        </div>
      ) : (
        <div className="shadow-card overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3.5">N°</th>
                <th className="px-4 py-3.5">Date / Heure</th>
                <th className="px-4 py-3.5">Vendeur</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Paiement</th>
                <th className="px-4 py-3.5 text-right">HT</th>
                <th className="px-4 py-3.5 text-right">TVA 18 %</th>
                <th className="px-4 py-3.5 text-right">CAC 5 %</th>
                <th className="px-4 py-3.5 text-right">TTC</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]/80">
              {ventesFiltrees.map((v) => {
                const estAvoir = v.statut === 'avoir';
                const restantes = !estAvoir
                  ? calculerQuantitesRestantesAnnulables(v.id, ventes, toutesLignes)
                  : new Map<string, number>();
                const peutAnnuler =
                  !estAvoir && Array.from(restantes.values()).some((q) => q > 0);

                return (
                  <tr
                    key={v.id}
                    className={`transition-colors ${
                      estAvoir
                        ? 'bg-[var(--color-error-bg)]/45 hover:bg-[var(--color-error-bg)]/65'
                        : 'hover:bg-[var(--color-surface-subtle)]/55'
                    }`}
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-bold">#{v.id}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">
                      {formaterDateHeure(v.dateHeure)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{v.vendeur}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {estAvoir ? (
                        <span className="text-[var(--color-error)]">
                          Avoir (réf. #{v.venteOrigineId})
                        </span>
                      ) : (
                        <span className="text-[var(--color-success)]">
                          {peutAnnuler ? 'Validée' : 'Soldée (avoir)'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>{libelleModePaiement(v.modePaiement)}</div>
                      {v.referencePaiement && (
                        <div className="text-[10px] text-[var(--color-text-muted)]">
                          Réf. {v.referencePaiement}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums">
                      {formaterFCFA(v.totalHT, parametres.devise)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-[var(--color-text-muted)]">
                      {formaterFCFA(v.tva, parametres.devise)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-[var(--color-text-muted)]">
                      {formaterFCFA(v.centimeAdditionnel ?? 0, parametres.devise)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold tabular-nums ${
                        estAvoir ? 'text-[var(--color-error)]' : 'text-[var(--color-text)]'
                      }`}
                    >
                      {formaterFCFA(v.totalTTC, parametres.devise)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onVoirTicket(v)}
                          aria-label={`Voir le document #${v.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-accent)]"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Ticket
                        </button>
                        {!estAvoir && (
                          <button
                            type="button"
                            disabled={!peutAnnuler}
                            onClick={() => onOuvrirAvoir(v)}
                            aria-label={`Créer un avoir pour la vente #${v.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-error)]/40 px-2.5 py-1.5 text-xs font-medium text-[var(--color-error)] hover:bg-[var(--color-error-bg)] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Avoir
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
