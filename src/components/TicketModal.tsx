import { useMemo, useState } from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import { genererTexteDocument } from '../lib/rules';
import { formaterDateHeure, formaterFCFA, libelleModePaiement } from '../lib/utils';
import type { ParametresBoutique, Produit, TypeDocument, VenteComplete } from '../types/caisse';

interface TicketModalProps {
  vente: VenteComplete;
  parametres: ParametresBoutique;
  produits: Produit[];
  onClose: () => void;
}

const FORMATS: Array<{ id: TypeDocument; label: string }> = [
  { id: 'ticket', label: 'Ticket' },
  { id: 'recu', label: 'Reçu' },
  { id: 'facture', label: 'Facture' },
];

export function TicketModal({ vente, parametres, produits, onClose }: TicketModalProps) {
  const [typeDoc, setTypeDoc] = useState<TypeDocument>('ticket');

  const mapProduits = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const tauxTva = vente.tauxTva ?? parametres.tva;
  const tauxCentime = vente.tauxCentimeAdditionnel ?? parametres.centimeAdditionnel;
  const estAvoir = vente.statut === 'avoir';

  const titreDoc = estAvoir
    ? `AVOIR (Réf. vente #${vente.venteOrigineId})`
    : typeDoc === 'facture'
      ? 'FACTURE'
      : typeDoc === 'recu'
        ? 'REÇU DE PAIEMENT'
        : 'TICKET DE CAISSE';

  const texteWhatsApp = useMemo(
    () =>
      genererTexteDocument({
        typeDoc,
        nomBoutique: parametres.nomBoutique,
        telephoneBoutique: parametres.telephoneBoutique,
        adresseBoutique: parametres.adresseBoutique,
        devise: parametres.devise,
        vente,
        lignes: vente.lignes.map((l) => ({
          ...l,
          nomProduit: l.nomProduit ?? mapProduits.get(l.produitId)?.nom ?? l.produitId,
        })),
        tauxTva,
        tauxCentime,
      }),
    [
      typeDoc,
      parametres.nomBoutique,
      parametres.telephoneBoutique,
      parametres.adresseBoutique,
      parametres.devise,
      vente,
      mapProduits,
      tauxTva,
      tauxCentime,
    ],
  );

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(texteWhatsApp)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
    >
      <div className="animate-modal w-full max-w-md overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl">
        <div className="no-print header-bar flex items-center justify-between px-5 py-3.5 text-white">
          <h2 id="ticket-modal-title" className="text-sm font-semibold tracking-wide">
            {estAvoir ? `Avoir #${vente.id}` : `Document vente #${vente.id}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le document"
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sélecteur Ticket / Reçu / Facture */}
        {!estAvoir && (
          <div className="no-print space-y-2 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-2.5">
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeDoc(f.id)}
                  aria-pressed={typeDoc === f.id}
                  className={`rounded-md py-1.5 text-xs font-semibold transition ${
                    typeDoc === f.id
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="max-h-[58vh] overflow-y-auto bg-[var(--color-bg)]/60 p-5">
          <div
            id="ticket-print-area"
            className={`receipt-paper mx-auto w-full rounded-xl border border-dashed border-[var(--color-border-strong)] p-5 font-mono text-xs text-[#141A21] ${
              typeDoc === 'facture' ? 'max-w-md' : 'max-w-sm'
            }`}
          >
            <div className="border-b border-dashed border-[#D1D5DB] pb-3 text-center">
              <p className="text-sm font-bold tracking-wide text-[#0F2A44]">
                {parametres.nomBoutique}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                {parametres.adresseBoutique?.trim() || 'Pointe-Noire, République du Congo'}
              </p>
              {parametres.telephoneBoutique?.trim() && (
                <p className="text-[11px] font-medium text-[#1A1A1A]">
                  Tél : {parametres.telephoneBoutique.trim()}
                </p>
              )}
              <p className="mt-2 inline-block rounded bg-[#0F2A44] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                {titreDoc}
              </p>
            </div>

            <div className="space-y-1 border-b border-dashed border-[#D1D5DB] py-2.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">N°</span>
                <span className="font-semibold tabular-nums">#{vente.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Date</span>
                <span className="tabular-nums">{formaterDateHeure(vente.dateHeure)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Vendeur</span>
                <span>{vente.vendeur}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Paiement</span>
                <span className="font-semibold">{libelleModePaiement(vente.modePaiement)}</span>
              </div>
              {vente.referencePaiement?.trim() && (
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Réf. MoMo</span>
                  <span className="font-medium tabular-nums">{vente.referencePaiement.trim()}</span>
                </div>
              )}
            </div>

            <table className="w-full border-b border-dashed border-[#D1D5DB] py-2 text-[11px]">
              <thead>
                <tr className="text-left text-[#6B7280]">
                  <th className="py-1 font-medium">Article</th>
                  <th className="py-1 text-right font-medium">Qté</th>
                  <th className="py-1 text-right font-medium">P.U.</th>
                  <th className="py-1 text-right font-medium">HT</th>
                </tr>
              </thead>
              <tbody>
                {vente.lignes.map((ligne, idx) => {
                  const nom =
                    ligne.nomProduit ?? mapProduits.get(ligne.produitId)?.nom ?? ligne.produitId;
                  const montantHT = ligne.quantite * ligne.prixUnitaire;
                  return (
                    <tr key={`${ligne.produitId}-${idx}`} className="align-top">
                      <td className="py-1 pr-2">
                        <div className="font-medium text-[#1A1A1A]">{nom}</div>
                        <div className="text-[10px] text-[#6B7280]">{ligne.produitId}</div>
                      </td>
                      <td className="py-1 text-right tabular-nums">{ligne.quantite}</td>
                      <td className="py-1 text-right tabular-nums">{ligne.prixUnitaire}</td>
                      <td className="py-1 text-right font-semibold tabular-nums">{montantHT}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="space-y-1 py-2.5 text-[11px]">
              {vente.montantRemise != null && vente.montantRemise !== 0 && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#6B7280]">Total HT brut</span>
                    <span className="tabular-nums">
                      {formaterFCFA(
                        vente.totalHTBrut ?? vente.totalHT + vente.montantRemise,
                        parametres.devise,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#DC2626]">
                    <span>
                      Remise
                      {vente.typeRemise === 'pct' && vente.valeurRemise != null
                        ? ` (${vente.valeurRemise} %)`
                        : ''}
                    </span>
                    <span className="font-semibold tabular-nums">
                      -{formaterFCFA(Math.abs(vente.montantRemise), parametres.devise)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Total HT</span>
                <span className="font-medium tabular-nums">
                  {formaterFCFA(vente.totalHT, parametres.devise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">TVA ({tauxTva} %)</span>
                <span className="tabular-nums">{formaterFCFA(vente.tva, parametres.devise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Centime add. ({tauxCentime} % TVA)</span>
                <span className="tabular-nums">
                  {formaterFCFA(vente.centimeAdditionnel ?? 0, parametres.devise)}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between border-t border-[#1A1A1A] pt-1.5 text-sm font-bold">
                <span>TOTAL TTC</span>
                <span className="tabular-nums">
                  {formaterFCFA(vente.totalTTC, parametres.devise)}
                </span>
              </div>
              {vente.modePaiement === 'especes' && !estAvoir && vente.montantRecu != null && (
                <div className="mt-2 space-y-0.5 border-t border-dashed border-[#D1D5DB] pt-2 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-[#6B7280]">Montant reçu</span>
                    <span className="tabular-nums">
                      {formaterFCFA(vente.montantRecu, parametres.devise)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-[#0F2A44]">
                    <span>Monnaie rendue</span>
                    <span className="tabular-nums">
                      {formaterFCFA(vente.monnaieRendue ?? 0, parametres.devise)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-[#D1D5DB] pt-2.5 text-center text-[10px] text-[#6B7280]">
              <p className="font-medium text-[#1A1A1A]">
                {typeDoc === 'facture'
                  ? 'Arrêtée la présente facture à la somme indiquée TTC.'
                  : 'Merci pour votre achat !'}
              </p>
              <p className="mt-0.5">
                Prix HT + TVA {tauxTva} % + Centime add. {tauxCentime} % (TVA)
              </p>
            </div>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-5 py-3.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-110 active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition hover:bg-[var(--color-bg)]"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Printer className="h-4 w-4" />
              Imprimer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
