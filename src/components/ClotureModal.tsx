import { useMemo, useState } from 'react';
import { CalendarCheck, MessageCircle, Printer, X } from 'lucide-react';
import { calculerClotureJournaliere, genererTexteCloture } from '../lib/rules';
import { formaterFCFA } from '../lib/utils';
import type { ParametresBoutique, VenteComplete } from '../types/caisse';

interface ClotureModalProps {
  ventes: VenteComplete[];
  parametres: ParametresBoutique;
  onClose: () => void;
}

function getDateLocaleInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ClotureModal({ ventes, parametres, onClose }: ClotureModalProps) {
  const [dateCible, setDateCible] = useState(getDateLocaleInput);
  const toutesLignes = useMemo(() => ventes.flatMap((v) => v.lignes), [ventes]);

  const cloture = useMemo(
    () => calculerClotureJournaliere(ventes, toutesLignes, dateCible),
    [ventes, toutesLignes, dateCible],
  );

  const texteWhatsApp = useMemo(
    () => genererTexteCloture(parametres.nomBoutique, parametres.devise, cloture),
    [parametres.nomBoutique, parametres.devise, cloture],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloture-modal-title"
    >
      <div className="animate-modal w-full max-w-md overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl">
        <div className="no-print header-bar flex items-center justify-between px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 id="cloture-modal-title" className="text-sm font-semibold">
              Clôture journalière (Rapport Z)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la clôture journalière"
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="no-print flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-2.5">
          <label htmlFor="date-cloture" className="text-xs font-semibold text-[var(--color-text-muted)]">
            Date à clôturer
          </label>
          <input
            id="date-cloture"
            type="date"
            value={dateCible}
            onChange={(e) => setDateCible(e.target.value)}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-text)]"
          />
        </div>

        <div className="max-h-[62vh] overflow-y-auto bg-[var(--color-bg)]/60 p-5">
          <div
            id="ticket-print-area"
            className="receipt-paper mx-auto w-full max-w-sm rounded-xl border border-dashed border-[var(--color-border-strong)] p-5 font-mono text-xs text-[#141A21]"
          >
            <div className="border-b border-dashed border-[#D1D5DB] pb-3 text-center">
              <p className="text-sm font-bold text-[#0F2A44]">{parametres.nomBoutique}</p>
              {parametres.adresseBoutique?.trim() && (
                <p className="text-[10px] text-[#6B7280]">{parametres.adresseBoutique.trim()}</p>
              )}
              {parametres.telephoneBoutique?.trim() && (
                <p className="text-[10px] font-medium text-[#1A1A1A]">
                  Tél : {parametres.telephoneBoutique.trim()}
                </p>
              )}
              <p className="mt-1 inline-block rounded bg-[#0F2A44] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                CLÔTURE DE CAISSE — {cloture.dateCible}
              </p>
            </div>

            <div className="space-y-1 border-b border-dashed border-[#D1D5DB] py-2.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Ventes validées</span>
                <span className="font-bold tabular-nums">{cloture.nbVentes}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Avoirs émis</span>
                <span className="font-semibold tabular-nums text-[#DC2626]">{cloture.nbAvoirs}</span>
              </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-[#D1D5DB] py-2.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Total HT net</span>
                <span className="tabular-nums">{formaterFCFA(cloture.totalHT, parametres.devise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">TVA ({parametres.tva} %)</span>
                <span className="tabular-nums">{formaterFCFA(cloture.tva, parametres.devise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Centime add. ({parametres.centimeAdditionnel} % TVA)</span>
                <span className="tabular-nums">
                  {formaterFCFA(cloture.centimeAdditionnel, parametres.devise)}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between border-t border-[#1A1A1A] pt-1.5 text-sm font-bold">
                <span>TOTAL TTC NET</span>
                <span className="tabular-nums">{formaterFCFA(cloture.totalTTC, parametres.devise)}</span>
              </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-[#D1D5DB] py-2.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Encaissé Espèces</span>
                <span className="font-bold tabular-nums">
                  {formaterFCFA(cloture.especesTTC, parametres.devise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Encaissé Mobile Money</span>
                <span className="font-bold tabular-nums">
                  {formaterFCFA(cloture.mobileMoneyTTC, parametres.devise)}
                </span>
              </div>
              <div className="flex justify-between text-[#16A34A]">
                <span>Marge brute HT</span>
                <span className="font-bold tabular-nums">
                  {formaterFCFA(cloture.margeBruteHT, parametres.devise)}
                </span>
              </div>
            </div>

            {cloture.parVendeur.length > 0 && (
              <div className="pt-2.5 text-[11px]">
                <p className="mb-1 font-bold text-[#0F2A44]">Détail par vendeur</p>
                {cloture.parVendeur.map((v) => (
                  <div key={v.vendeur} className="flex justify-between">
                    <span>
                      {v.vendeur} ({v.nbVentes}v{v.nbAvoirs > 0 ? ` / ${v.nbAvoirs}av` : ''})
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formaterFCFA(v.totalTTC, parametres.devise)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-5 py-3.5">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(texteWhatsApp)}`}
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
