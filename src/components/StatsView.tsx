import { useMemo, useRef, useState } from 'react';
import { CalendarCheck, Download, Plus, RotateCcw, Trash2, TrendingUp, Upload } from 'lucide-react';
import { calculerStatistiques, calculerVentes7Jours } from '../lib/rules';
import { formaterDateHeure, formaterFCFA } from '../lib/utils';
import type { ParametresBoutique, Produit, VenteComplete } from '../types/caisse';

interface StatsViewProps {
  ventes: VenteComplete[];
  produits: Produit[];
  parametres: ParametresBoutique;
  onSauvegarderParametres: (p: ParametresBoutique) => Promise<void>;
  onExporter: () => Promise<void>;
  onImporter: (rawJson: unknown) => Promise<void>;
  onReinitialiser: () => Promise<void>;
  onOuvrirCloture: () => void;
}

export function StatsView({
  ventes,
  produits,
  parametres,
  onSauvegarderParametres,
  onExporter,
  onImporter,
  onReinitialiser,
  onOuvrirCloture,
}: StatsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [nomBoutique, setNomBoutique] = useState(parametres.nomBoutique);
  const [telephoneBoutique, setTelephoneBoutique] = useState(parametres.telephoneBoutique ?? '');
  const [adresseBoutique, setAdresseBoutique] = useState(
    parametres.adresseBoutique ?? 'Pointe-Noire, République du Congo',
  );
  const [nouveauVendeur, setNouveauVendeur] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingImport, setPendingImport] = useState<unknown>(null);

  const vendeurs = parametres.vendeurs && parametres.vendeurs.length > 0
    ? parametres.vendeurs
    : [parametres.vendeurActif];

  const toutesLignes = useMemo(() => ventes.flatMap((v) => v.lignes), [ventes]);
  const stats = useMemo(
    () => calculerStatistiques(ventes, toutesLignes, produits),
    [ventes, toutesLignes, produits],
  );
  const serie7Jours = useMemo(() => calculerVentes7Jours(ventes), [ventes]);
  const max7Jours = Math.max(1, ...serie7Jours.map((p) => p.totalTTC));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setPendingImport(parsed);
    } catch {
      await onImporter(null); // déclenche l'erreur lisible dans App
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveParams = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSauvegarderParametres({
      ...parametres,
      nomBoutique: nomBoutique.trim() || parametres.nomBoutique,
      telephoneBoutique: telephoneBoutique.trim(),
      adresseBoutique: adresseBoutique.trim() || 'Pointe-Noire, République du Congo',
    });
  };

  const handleAjouterVendeur = async () => {
    const nom = nouveauVendeur.trim();
    if (!nom || vendeurs.includes(nom)) return;
    const liste = [...vendeurs, nom];
    await onSauvegarderParametres({
      ...parametres,
      vendeurs: liste,
      vendeurActif: nom,
    });
    setNouveauVendeur('');
  };

  const handleSupprimerVendeur = async (nom: string) => {
    if (vendeurs.length <= 1) return;
    const liste = vendeurs.filter((v) => v !== nom);
    await onSauvegarderParametres({
      ...parametres,
      vendeurs: liste,
      vendeurActif: parametres.vendeurActif === nom ? liste[0] : parametres.vendeurActif,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--color-text)]">Statistiques & paramètres</h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Chiffres nets déduits des avoirs (semaine du lundi au dimanche, coût d’achat figé à la vente).
          </p>
        </div>
        <button
          type="button"
          onClick={onOuvrirCloture}
          className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold"
        >
          <CalendarCheck className="h-4 w-4" />
          Clôture journalière
        </button>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="shadow-card rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">CA TTC du jour</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight tabular-nums text-[var(--color-primary)] dark:text-[var(--color-accent)]">
            {formaterFCFA(stats.caTTCJour, parametres.devise)}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
            HT : {formaterFCFA(stats.caHTJour, parametres.devise)} · {stats.nbVentesJour} vente
            {stats.nbVentesJour > 1 ? 's' : ''}
          </p>
        </div>

        <div className="shadow-card rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">CA TTC de la semaine</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight tabular-nums text-[var(--color-text)]">
            {formaterFCFA(stats.caTTCSemaine, parametres.devise)}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
            HT : {formaterFCFA(stats.caHTSemaine, parametres.devise)} · {stats.nbVentesSemaine} vente
            {stats.nbVentesSemaine > 1 ? 's' : ''}
          </p>
        </div>

        <div className="shadow-card rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Marge brute nette</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight tabular-nums text-[var(--color-success)]">
            {formaterFCFA(stats.margeBruteTotale, parametres.devise)}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
            Taux : {stats.margeBrutePct} % · Coût :{' '}
            {formaterFCFA(stats.coutAchatNetTotal, parametres.devise)}
          </p>
        </div>

        <div className="shadow-card rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Taxes collectées (net)</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight tabular-nums text-[var(--color-text)]">
            {formaterFCFA(stats.tvaNetTotal + stats.centimeNetTotal, parametres.devise)}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
            TVA 18 % : {formaterFCFA(stats.tvaNetTotal, parametres.devise)} · CAC 5 % :{' '}
            {formaterFCFA(stats.centimeNetTotal, parametres.devise)}
          </p>
        </div>
      </div>

      {/* Graphique des 7 derniers jours */}
      <div className="shadow-card rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--color-text)]">
            Ventes TTC des 7 derniers jours
          </h3>
          <span className="font-mono text-xs font-semibold tabular-nums text-[var(--color-text-muted)]">
            Total : {formaterFCFA(serie7Jours.reduce((s, p) => s + p.totalTTC, 0), parametres.devise)}
          </span>
        </div>
        <div className="grid grid-cols-7 items-end gap-2.5 pt-2" data-testid="chart-7-jours">
          {serie7Jours.map((pt, index) => {
            const pct = pt.totalTTC > 0 ? Math.max(10, Math.round((pt.totalTTC / max7Jours) * 100)) : 4;
            const estAujourdhui = index === serie7Jours.length - 1;
            return (
              <div key={pt.dateIso} className="flex flex-col items-center gap-2">
                <span className="font-mono text-[10px] font-semibold tabular-nums text-[var(--color-text-muted)]">
                  {pt.totalTTC === 0
                    ? '0'
                    : pt.totalTTC < 1000
                      ? pt.totalTTC
                      : `${(pt.totalTTC / 1000).toFixed(pt.totalTTC % 1000 === 0 ? 0 : 1).replace('.', ',')}k`}
                </span>
                <div className="flex h-28 w-full max-w-[52px] items-end rounded-xl bg-[var(--color-surface-subtle)] p-1">
                  <div
                    className={`w-full rounded-lg transition-all duration-300 ${
                      pt.totalTTC > 0
                        ? 'bg-gradient-to-t from-[var(--color-primary)] to-[var(--color-accent)]'
                        : 'bg-[var(--color-border)]/80'
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${pt.label} : ${formaterFCFA(pt.totalTTC, parametres.devise)} (${pt.nbVentes} vente${pt.nbVentes > 1 ? 's' : ''})`}
                  />
                </div>
                <span
                  className={`text-[11px] capitalize ${
                    estAujourdhui
                      ? 'font-bold text-[var(--color-primary)] dark:text-[var(--color-accent)]'
                      : 'font-medium text-[var(--color-text-muted)]'
                  }`}
                >
                  {pt.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Répartition paiement & Top produits */}
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <div className="shadow-card space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-text)]">
            <TrendingUp className="h-4 w-4 text-[var(--color-accent)]" />
            Synthèse globale
          </h3>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Ventes validées</dt>
              <dd className="font-mono font-semibold tabular-nums">{stats.nbVentesTotal}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Avoirs émis</dt>
              <dd className="font-mono font-semibold tabular-nums text-[var(--color-error)]">
                {stats.nbAvoirsTotal}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Panier moyen TTC</dt>
              <dd className="font-mono font-semibold tabular-nums">
                {formaterFCFA(stats.panierMoyenTTC, parametres.devise)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[var(--color-border)] pt-2.5">
              <dt className="text-[var(--color-text-muted)]">Encaissé Espèces</dt>
              <dd className="font-mono font-bold tabular-nums">
                {formaterFCFA(stats.parModePaiement.especes, parametres.devise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Encaissé Mobile Money</dt>
              <dd className="font-mono font-bold tabular-nums">
                {formaterFCFA(stats.parModePaiement.mobile_money, parametres.devise)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="shadow-card overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="border-b border-[var(--color-border)] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[var(--color-text)]">
              Produits les plus vendus (quantités nettes)
            </h3>
          </div>
          {stats.topProduits.length === 0 ? (
            <p className="p-8 text-center text-sm text-[var(--color-text-muted)]">
              Aucune vente nette enregistrée.
            </p>
          ) : (
            <table className="w-full min-w-[460px] text-left text-sm">
              <thead className="bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-4 py-3">Produit</th>
                  <th className="px-4 py-3 text-right">Qté nette</th>
                  <th className="px-4 py-3 text-right">CA HT net</th>
                  <th className="px-4 py-3 text-right">Marge brute</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/80">
                {stats.topProduits.map((p) => (
                  <tr key={p.produitId}>
                    <td className="px-4 py-2.5 font-medium">
                      {p.nom}
                      <span className="ml-1.5 font-mono text-xs text-[var(--color-text-muted)]">
                        {p.produitId}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                      {p.quantiteNette}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formaterFCFA(p.caHTNet, parametres.devise)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[var(--color-success)]">
                      {formaterFCFA(p.margeBrute, parametres.devise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Paramètres & Sauvegarde */}
      <div className="grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleSaveParams}
          className="shadow-card space-y-3.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
        >
          <h3 className="text-sm font-bold text-[var(--color-text)]">
            Paramètres de démonstration
          </h3>
          <label className="block space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
            Nom de la boutique (affiché sur le ticket)
            <input
              type="text"
              value={nomBoutique}
              onChange={(e) => setNomBoutique(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              Téléphone boutique
              <input
                type="tel"
                value={telephoneBoutique}
                onChange={(e) => setTelephoneBoutique(e.target.value)}
                placeholder="+242 06 000 00 00"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              Adresse / Quartier
              <input
                type="text"
                value={adresseBoutique}
                onChange={(e) => setAdresseBoutique(e.target.value)}
                placeholder="Pointe-Noire, Congo"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </label>
          </div>
          <div className="space-y-2 border-t border-[var(--color-border)] pt-3">
            <p className="text-xs font-semibold text-[var(--color-text-muted)]">
              Liste des vendeurs ({vendeurs.length})
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={nouveauVendeur}
                onChange={(e) => setNouveauVendeur(e.target.value)}
                placeholder="Nom du vendeur à ajouter…"
                className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs text-[var(--color-text)]"
              />
              <button
                type="button"
                onClick={handleAjouterVendeur}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-bold text-[var(--color-accent-ink)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter
              </button>
            </div>
            <ul className="space-y-1">
              {vendeurs.map((nom) => (
                <li
                  key={nom}
                  className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onSauvegarderParametres({ ...parametres, vendeurActif: nom })}
                    className={`font-semibold ${
                      parametres.vendeurActif === nom
                        ? 'text-[var(--color-accent)]'
                        : 'text-[var(--color-text)]'
                    }`}
                  >
                    {nom}
                    {parametres.vendeurActif === nom ? ' (actif)' : ''}
                  </button>
                  {vendeurs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleSupprimerVendeur(nom)}
                      aria-label={`Supprimer le vendeur ${nom}`}
                      className="text-[var(--color-text-muted)] hover:text-[var(--color-error)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <p className="rounded-lg bg-[var(--color-surface-subtle)] p-2.5 text-[11px] text-[var(--color-text-muted)]">
            Fiscalité appliquée : TVA {parametres.tva} % sur le HT + Centime additionnel{' '}
            {parametres.centimeAdditionnel} % de la TVA (taux effectif 18,9 %). Base locale :{' '}
            <strong className="text-[var(--color-text)]">caisseProDB v2</strong>.
          </p>
          <button
            type="submit"
            className="btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold"
          >
            Enregistrer les paramètres
          </button>
        </form>

        <div className="shadow-card space-y-3.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h3 className="text-sm font-bold text-[var(--color-text)]">
            Sauvegarde & restauration (JSON)
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            Exportez l’intégralité d’IndexedDB (produits, ventes, lignes, approvisionnements et
            paramètres) ou restaurez une sauvegarde vérifiée.
          </p>
          <p className="rounded-lg bg-[var(--color-surface-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--color-text-muted)]">
            {parametres.derniereSauvegarde
              ? `Dernière sauvegarde : ${formaterDateHeure(parametres.derniereSauvegarde)}`
              : 'Aucune sauvegarde JSON effectuée pour le moment — pensez à sauvegarder régulièrement.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExporter}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--color-accent)] px-4 text-xs font-bold text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)]"
            >
              <Download className="h-4 w-4" />
              Exporter JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--color-accent)]"
            >
              <Upload className="h-4 w-4" />
              Importer JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="border-t border-[var(--color-border)] pt-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-error)] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réinitialiser les données de démonstration
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-error-bg)] p-3 text-xs">
                <span className="font-medium text-[var(--color-error)]">
                  Confirmer la réinitialisation complète ?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-medium text-[var(--color-text)]"
                  >
                    Non
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onReinitialiser();
                      setConfirmReset(false);
                    }}
                    className="rounded bg-[var(--color-error)] px-2.5 py-1 font-semibold text-white"
                  >
                    Oui, réinitialiser
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation d'import JSON */}
      {pendingImport !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal w-full max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[var(--color-text)]">
              Confirmer la restauration ?
            </h3>
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">
              Cette action remplace les données actuelles par celles du fichier JSON sélectionné.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  const data = pendingImport;
                  setPendingImport(null);
                  await onImporter(data);
                }}
                className="rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-white"
              >
                Remplacer les données
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
