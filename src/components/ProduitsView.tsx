import { useState } from 'react';
import { AlertTriangle, Edit2, PackagePlus, Plus, Trash2, X } from 'lucide-react';
import { getNiveauStock } from '../lib/rules';
import { formaterFCFA } from '../lib/utils';
import type { ParametresBoutique, Produit } from '../types/caisse';

interface ProduitsViewProps {
  produits: Produit[];
  parametres: ParametresBoutique;
  onSauvegarder: (produit: Produit) => Promise<void>;
  onSupprimer: (produitId: string) => Promise<void>;
  onReapprovisionner: (produitId: string) => void;
}

const VIDE: Produit = {
  id: '',
  nom: '',
  categorie: 'Alimentation',
  prixVente: 0,
  prixAchat: 0,
  stock: 0,
  seuilAlerte: 5,
};

export function ProduitsView({
  produits,
  parametres,
  onSauvegarder,
  onSupprimer,
  onReapprovisionner,
}: ProduitsViewProps) {
  const [formOuvert, setFormOuvert] = useState(false);
  const [enEdition, setEnEdition] = useState(false);
  const [draft, setDraft] = useState<Produit>(VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const [produitASupprimer, setProduitASupprimer] = useState<Produit | null>(null);

  const alertes = produits.filter((p) => getNiveauStock(p) !== 'ok');

  const ouvrirNouveau = () => {
    setEnEdition(false);
    setDraft(VIDE);
    setErreur(null);
    setFormOuvert(true);
  };

  const ouvrirEdition = (p: Produit) => {
    setEnEdition(true);
    setDraft({ ...p });
    setErreur(null);
    setFormOuvert(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    try {
      await onSauvegarder(draft);
      setFormOuvert(false);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Erreur d’enregistrement.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--color-text)]">Gestion des produits</h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Prix HT en {parametres.devise}. Les prix d’achat initiaux sont des valeurs de démonstration.
          </p>
        </div>
        <button
          type="button"
          onClick={ouvrirNouveau}
          className="btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" />
          Nouveau produit
        </button>
      </div>

      {alertes.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[var(--color-warning)]/50 bg-[var(--color-warning-bg)] p-4 text-sm"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-warning)]" />
          <div>
            <p className="font-bold text-[var(--color-text)]">
              {alertes.length} alerte{alertes.length > 1 ? 's' : ''} de stock
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              {alertes
                .map(
                  (p) =>
                    `${p.id} (${p.nom}) : ${
                      p.stock <= 0 ? 'RUPTURE' : `${p.stock} restants (seuil ${p.seuilAlerte})`
                    }`,
                )
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      {formOuvert && (
        <form
          onSubmit={handleSubmit}
          className="shadow-card animate-modal rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--color-text)]">
              {enEdition ? `Modifier ${draft.id}` : 'Ajouter un produit'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOuvert(false)}
              aria-label="Fermer le formulaire produit"
              className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              Code produit
              <input
                required
                disabled={enEdition}
                value={draft.id}
                onChange={(e) => setDraft({ ...draft, id: e.target.value.toUpperCase() })}
                placeholder="ex. A07"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)] disabled:opacity-60"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              Nom du produit
              <input
                required
                value={draft.nom}
                onChange={(e) => setDraft({ ...draft, nom: e.target.value })}
                placeholder="ex. Riz 1 kg"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              Catégorie
              <input
                required
                value={draft.categorie}
                onChange={(e) => setDraft({ ...draft, categorie: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              Prix vente HT ({parametres.devise})
              <input
                required
                type="number"
                min={0}
                value={draft.prixVente}
                onChange={(e) => setDraft({ ...draft, prixVente: Number(e.target.value) })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              Prix achat HT ({parametres.devise})
              <input
                required
                type="number"
                min={0}
                value={draft.prixAchat}
                onChange={(e) => setDraft({ ...draft, prixAchat: Number(e.target.value) })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
                Stock
                <input
                  required
                  type="number"
                  min={0}
                  step={1}
                  value={draft.stock}
                  onChange={(e) =>
                    setDraft({ ...draft, stock: Math.floor(Number(e.target.value) || 0) })
                  }
                  className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
                Seuil alerte
                <input
                  required
                  type="number"
                  min={0}
                  step={1}
                  value={draft.seuilAlerte}
                  onChange={(e) =>
                    setDraft({ ...draft, seuilAlerte: Math.floor(Number(e.target.value) || 0) })
                  }
                  className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
                />
              </label>
            </div>
          </div>

          {erreur && (
            <p className="mt-3 rounded-lg bg-[var(--color-error-bg)] px-3 py-2 text-xs font-medium text-[var(--color-error)]">
              {erreur}
            </p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOuvert(false)}
              className="rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition hover:bg-[var(--color-surface-subtle)]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="btn-accent rounded-xl px-4 py-2 text-sm font-bold"
            >
              Enregistrer
            </button>
          </div>
        </form>
      )}

      <div className="shadow-card overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-muted)]">
            <tr>
              <th className="px-4 py-3.5">Code</th>
              <th className="px-4 py-3.5">Produit</th>
              <th className="px-4 py-3.5">Catégorie</th>
              <th className="px-4 py-3.5 text-right">Prix vente HT</th>
              <th className="px-4 py-3.5 text-right">Coût achat</th>
              <th className="px-4 py-3.5 text-right">Stock</th>
              <th className="px-4 py-3.5 text-right">Seuil</th>
              <th className="px-4 py-3.5">État</th>
              <th className="px-4 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]/80">
            {produits.map((p) => {
              const niveau = getNiveauStock(p);
              return (
                <tr key={p.id} className="transition-colors hover:bg-[var(--color-surface-subtle)]/55">
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[var(--color-text-muted)]">
                    {p.id}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[var(--color-text)]">{p.nom}</td>
                  <td className="px-4 py-3 text-xs text-[var(--color-text-muted)]">{p.categorie}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formaterFCFA(p.prixVente, parametres.devise)}
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums text-[var(--color-text-muted)]">
                    {formaterFCFA(p.prixAchat, parametres.devise)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{p.stock}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-[var(--color-text-muted)]">
                    {p.seuilAlerte}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold">
                    {niveau === 'rupture' ? (
                      <span className="text-[var(--color-error)]">Rupture</span>
                    ) : niveau === 'faible' ? (
                      <span className="text-[var(--color-warning)]">Stock faible</span>
                    ) : (
                      <span className="text-[var(--color-success)]">OK</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {niveau !== 'ok' && (
                        <button
                          type="button"
                          onClick={() => onReapprovisionner(p.id)}
                          aria-label={`Réapprovisionner ${p.nom}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-accent)]/60 px-2 py-1.5 text-xs font-semibold text-[var(--color-accent)] hover:bg-[var(--color-accent)]/10"
                        >
                          <PackagePlus className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => ouvrirEdition(p)}
                        aria-label={`Modifier ${p.nom}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-accent)]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => setProduitASupprimer(p)}
                        aria-label={`Supprimer ${p.nom}`}
                        className="inline-flex items-center rounded-lg border border-[var(--color-error)]/40 p-1.5 text-[var(--color-error)] hover:bg-[var(--color-error-bg)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {produitASupprimer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suppr-produit-title"
        >
          <div className="animate-modal w-full max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <h3 id="suppr-produit-title" className="text-base font-bold text-[var(--color-text)]">
              Supprimer ce produit ?
            </h3>
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">
              <strong className="text-[var(--color-text)]">
                {produitASupprimer.id} — {produitASupprimer.nom}
              </strong>{' '}
              sera retiré du catalogue. Les anciennes ventes de l’historique resteront intactes.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProduitASupprimer(null)}
                className="rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = produitASupprimer.id;
                  setProduitASupprimer(null);
                  await onSupprimer(id);
                }}
                className="rounded-lg bg-[var(--color-error)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
