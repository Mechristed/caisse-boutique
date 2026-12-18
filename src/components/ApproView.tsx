import { useEffect, useMemo, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { formaterDateHeure, formaterFCFA } from '../lib/utils';
import type { Approvisionnement, ParametresBoutique, Produit } from '../types/caisse';

interface ApproViewProps {
  produits: Produit[];
  approvisionnements: Approvisionnement[];
  parametres: ParametresBoutique;
  produitInitialId?: string | null;
  onApprovisionner: (
    produitId: string,
    quantite: number,
    prixAchat: number,
    fournisseur: string,
  ) => Promise<void>;
}

export function ApproView({
  produits,
  approvisionnements,
  parametres,
  produitInitialId,
  onApprovisionner,
}: ApproViewProps) {
  const [produitId, setProduitId] = useState(produitInitialId ?? produits[0]?.id ?? '');
  const [quantite, setQuantite] = useState(10);
  const [prixAchat, setPrixAchat] = useState(produits[0]?.prixAchat ?? 0);
  const [fournisseur, setFournisseur] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const mapProduits = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);

  useEffect(() => {
    if (!produitInitialId) return;
    const prod = mapProduits.get(produitInitialId);
    if (prod) {
      setProduitId(prod.id);
      setPrixAchat(prod.prixAchat);
    }
  }, [produitInitialId, mapProduits]);

  const handleSelectProduit = (id: string) => {
    setProduitId(id);
    const prod = mapProduits.get(id);
    if (prod) setPrixAchat(prod.prixAchat);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setLoading(true);
    try {
      await onApprovisionner(produitId, Math.floor(quantite), prixAchat, fournisseur);
      setFournisseur('');
      setQuantite(10);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Erreur lors de l’approvisionnement.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <form
        onSubmit={handleSubmit}
        className="shadow-card h-fit space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <PackagePlus className="h-4 w-4" />
          </div>
          <h2 className="text-base font-bold tracking-tight text-[var(--color-text)]">
            Nouvelle entrée de stock
          </h2>
        </div>

        <label className="block space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
          Produit
          <select
            required
            value={produitId}
            onChange={(e) => handleSelectProduit(e.target.value)}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm text-[var(--color-text)]"
          >
            {produits.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} — {p.nom} (stock : {p.stock})
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
            Quantité reçue
            <input
              required
              type="number"
              min={1}
              step={1}
              value={quantite}
              onChange={(e) => setQuantite(Number(e.target.value))}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm font-semibold tabular-nums text-[var(--color-text)]"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
            Prix achat HT
            <input
              required
              type="number"
              min={0}
              value={prixAchat}
              onChange={(e) => setPrixAchat(Number(e.target.value))}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm font-semibold tabular-nums text-[var(--color-text)]"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
          Fournisseur
          <input
            required
            type="text"
            value={fournisseur}
            onChange={(e) => setFournisseur(e.target.value)}
            placeholder="ex. Dépôt Central Pointe-Noire"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm text-[var(--color-text)]"
          />
        </label>

        {erreur && (
          <p className="rounded-lg bg-[var(--color-error-bg)] px-3 py-2 text-xs font-medium text-[var(--color-error)]">
            {erreur}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-accent flex min-h-[46px] w-full items-center justify-center rounded-xl px-4 text-sm font-bold disabled:opacity-50"
        >
          {loading ? 'Enregistrement…' : 'Enregistrer l’approvisionnement'}
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-bold tracking-tight text-[var(--color-text)]">
          Entrées de stock <span className="font-mono text-sm font-semibold text-[var(--color-text-muted)]">({approvisionnements.length})</span>
        </h2>

        {approvisionnements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
            Aucun approvisionnement enregistré pour le moment.
          </div>
        ) : (
          <div className="shadow-card overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Produit</th>
                  <th className="px-4 py-3.5">Fournisseur</th>
                  <th className="px-4 py-3.5 text-right">Quantité</th>
                  <th className="px-4 py-3.5 text-right">P.U. achat</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/80">
                {approvisionnements.map((a) => {
                  const prod = mapProduits.get(a.produitId);
                  return (
                    <tr key={a.id ?? `${a.produitId}-${a.date}`} className="transition-colors hover:bg-[var(--color-surface-subtle)]/55">
                      <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">
                        {formaterDateHeure(a.date)}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {prod?.nom ?? a.produitId}
                        <span className="ml-1.5 font-mono text-xs text-[var(--color-text-muted)]">
                          {a.produitId}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">{a.fournisseur}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--color-success)]">
                        +{a.quantite}
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-[var(--color-text-muted)]">
                        {formaterFCFA(a.prixAchat, parametres.devise)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formaterFCFA(a.quantite * a.prixAchat, parametres.devise)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
