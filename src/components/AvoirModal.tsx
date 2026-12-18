import { useMemo, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { calculerQuantitesRestantesAnnulables, preparerAvoir } from '../lib/rules';
import { formaterFCFA } from '../lib/utils';
import type { LigneVente, ParametresBoutique, Produit, Vente, VenteComplete } from '../types/caisse';

interface AvoirModalProps {
  venteOrigine: VenteComplete;
  toutesVentes: Vente[];
  toutesLignes: LigneVente[];
  produits: Produit[];
  parametres: ParametresBoutique;
  onConfirm: (venteOrigineId: number, quantites: Record<string, number>) => Promise<void>;
  onClose: () => void;
}

export function AvoirModal({
  venteOrigine,
  toutesVentes,
  toutesLignes,
  produits,
  parametres,
  onConfirm,
  onClose,
}: AvoirModalProps) {
  const mapProduits = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const restantes = useMemo(
    () => calculerQuantitesRestantesAnnulables(venteOrigine.id, toutesVentes, toutesLignes),
    [venteOrigine.id, toutesVentes, toutesLignes],
  );

  const [quantites, setQuantites] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const l of venteOrigine.lignes) {
      init[l.produitId] = restantes.get(l.produitId) ?? 0;
    }
    return init;
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const preview = useMemo(
    () => preparerAvoir(venteOrigine, quantites, toutesVentes, toutesLignes),
    [venteOrigine, quantites, toutesVentes, toutesLignes],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (!preview.valide) {
      setErreur(preview.erreur ?? 'Avoir invalide.');
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm(venteOrigine.id, quantites);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Erreur lors de la création de l’avoir.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avoir-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-modal w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between bg-[#B91C1C] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4" />
            <h2 id="avoir-modal-title" className="text-sm font-semibold">
              Créer un avoir — Vente #{venteOrigine.id}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d’avoir"
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            La vente d’origine reste immuable. Cet avoir génère des quantités et montants négatifs et
            remet les articles en stock.
          </p>

          <div className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)]">
            {venteOrigine.lignes.map((ligne) => {
              const max = restantes.get(ligne.produitId) ?? 0;
              const nom =
                ligne.nomProduit ?? mapProduits.get(ligne.produitId)?.nom ?? ligne.produitId;
              const val = quantites[ligne.produitId] ?? 0;
              return (
                <div
                  key={ligne.produitId}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--color-text)]">
                      {nom}
                    </div>
                    <div className="text-xs text-[var(--color-text-muted)] tabular-nums">
                      {ligne.produitId} · Restant annulable : {max} / {ligne.quantite}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor={`avoir-qty-${ligne.produitId}`} className="sr-only">
                      Quantité à annuler pour {nom}
                    </label>
                    <input
                      id={`avoir-qty-${ligne.produitId}`}
                      type="number"
                      min={0}
                      max={max}
                      step={1}
                      value={val}
                      disabled={max === 0}
                      onChange={(e) => {
                        const next = Math.max(0, Math.min(max, Math.floor(Number(e.target.value) || 0)));
                        setQuantites((prev) => ({ ...prev, [ligne.produitId]: next }));
                      }}
                      className="w-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums text-[var(--color-text)] disabled:opacity-50"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {preview.totauxNegatifs && (
            <div className="space-y-1 rounded-lg border border-[var(--color-error)]/30 bg-[var(--color-error-bg)] p-3 text-xs">
              <div className="flex justify-between">
                <span>Total HT avoir</span>
                <span className="font-semibold tabular-nums">
                  {formaterFCFA(preview.totauxNegatifs.totalHT, parametres.devise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>TVA ({venteOrigine.tauxTva ?? parametres.tva} %)</span>
                <span className="tabular-nums">
                  {formaterFCFA(preview.totauxNegatifs.tva, parametres.devise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>
                  Centime add. ({venteOrigine.tauxCentimeAdditionnel ?? parametres.centimeAdditionnel} % TVA)
                </span>
                <span className="tabular-nums">
                  {formaterFCFA(preview.totauxNegatifs.centimeAdditionnel, parametres.devise)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--color-error)]/25 pt-1.5 text-sm font-bold text-[var(--color-error)]">
                <span>Total TTC avoir</span>
                <span className="tabular-nums">
                  {formaterFCFA(preview.totauxNegatifs.totalTTC, parametres.devise)}
                </span>
              </div>
            </div>
          )}

          {(erreur || !preview.valide) && (
            <p className="rounded-lg bg-[var(--color-error-bg)] px-3 py-2 text-xs font-medium text-[var(--color-error)]">
              {erreur ?? preview.erreur}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)]"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting || !preview.valide}
            className="rounded-lg bg-[var(--color-error)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Validation…' : 'Confirmer l’avoir'}
          </button>
        </div>
      </form>
    </div>
  );
}
