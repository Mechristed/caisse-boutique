import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import logoPonteCaisse from '../assets/images/pontecaisse_logo_1797633311390.jpg';

interface WelcomeScreenProps {
  nomBoutique: string;
  onCommencer: () => void;
}

export function WelcomeScreen({ nomBoutique, onCommencer }: WelcomeScreenProps) {
  const [imgErreur, setImgErreur] = useState(false);

  return (
    <div
      className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#0F2A44] via-[#0B1F33] to-[#071522] px-6 py-12 text-center text-white"
      data-testid="welcome-screen"
    >
      {/* Subtle ambient brass glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(201,168,106,0.16)_0%,transparent_68%)]"
      />

      <main className="animate-view relative z-10 flex w-full max-w-xl flex-col items-center">
        {/* Emblem logo */}
        <div className="mb-8 flex h-28 w-28 items-center justify-center overflow-hidden rounded-[28px] border border-[#C9A86A]/45 bg-[#0F2A44] shadow-[0_18px_48px_-12px_rgba(0,0,0,0.65),0_0_0_6px_rgba(201,168,106,0.08)] sm:h-32 sm:w-32">
          {!imgErreur ? (
            <img
              src={logoPonteCaisse}
              alt="Logo PonteCaisse"
              referrerPolicy="no-referrer"
              onError={() => setImgErreur(true)}
              className="h-full w-full scale-[1.34] object-cover"
            />
          ) : (
            <span className="font-display text-3xl font-extrabold tracking-tight text-[#C9A86A]">
              PC
            </span>
          )}
        </div>

        {/* Display headline */}
        <h1 className="font-display text-[clamp(1.9rem,4.8vw,3rem)] font-extrabold leading-[1.12] tracking-tight text-white">
          Bienvenue sur{' '}
          <span className="whitespace-nowrap">
            Ponte<span className="text-[#D9BC84]">Caisse</span>
          </span>
        </h1>

        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80 sm:text-base">
          Votre application de gestion de caisse, de suivi des stocks et de facturation pensée pour
          votre boutique.
        </p>

        {/* Quiet unboxed metadata */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#D9BC84]/90">
          <span>Pointe-Noire</span>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span>Fonctionne hors ligne</span>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span>TVA 18 % + Centime add. 5 %</span>
        </div>

        {/* Single primary CTA */}
        <button
          type="button"
          onClick={onCommencer}
          className="btn-accent mt-9 inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl px-8 font-display text-sm font-extrabold tracking-tight sm:text-[15px]"
        >
          Ouvrir la caisse
          <ArrowRight className="h-4 w-4" />
        </button>

        <p className="mt-10 text-xs text-white/50">{nomBoutique}</p>
      </main>
    </div>
  );
}
