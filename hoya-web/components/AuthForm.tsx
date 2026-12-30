"use client";

import Image from "next/image";
import Script from "next/script";
import { CreditCard, MapPin, ReceiptText, ShieldCheck } from "lucide-react";
import { useGoogleAuth } from "@/services/useGoogleAuth";

// Vos images, à placer dans le dossier public/
const LOGO = "/logo.png";
const FOND = "/fond.jpg";

const ATOUTS = [
  { Icone: MapPin, titre: "Choisissez", texte: "votre zone sur la carte" },
  { Icone: CreditCard, titre: "Payez", texte: "à l’avance, sans espèces" },
  { Icone: ReceiptText, titre: "Retrouvez", texte: "vos quittances à tout moment" },
];

export default function AuthForm() {
  const { boutonRef, preparer, envoi, erreur } = useGoogleAuth();

  return (
    <main className="flex min-h-dvh flex-col bg-base-100 text-base-content lg:grid lg:grid-cols-[1.15fr_1fr] lg:p-4">
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={preparer} />

      {/* Mobile : l’image telle quelle. PC : panneau avec texte */}
      <section className="relative flex min-h-56 flex-1 flex-col overflow-hidden bg-neutral lg:rounded-[2rem]">
        <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${FOND})` }} />
        <div aria-hidden="true" className="absolute inset-0 hidden bg-gradient-to-t from-black/80 via-black/35 to-black/20 lg:block" />

        <div className="relative hidden flex-1 flex-col justify-between p-12 text-white lg:flex">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-white shadow-lg">
              <Image src={LOGO} alt="Logo Hoya" width={40} height={40} priority className="size-9 object-contain" />
            </span>
            <span className="text-2xl font-black tracking-tight">Hoya</span>
          </div>

          <div>
            <h2 className="max-w-lg text-6xl font-black leading-[1.05] tracking-tight">
              Stationnez à Douala, <span className="text-primary">l’esprit tranquille.</span>
            </h2>
            <ol className="mt-10 hidden grid-cols-3 gap-3 lg:grid">
              {ATOUTS.map(({ Icone, titre, texte }) => (
                <li key={titre} className="rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
                  <Icone className="size-5" aria-hidden="true" />
                  <p className="mt-3 font-bold">{titre}</p>
                  <p className="text-sm text-white/70">{texte}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Sur mobile, une feuille qui remonte sur l'image */}
      <section className="relative z-10 -mt-6 flex flex-col items-center rounded-t-[2rem] bg-base-100 px-6 pt-7 pb-[max(1rem,env(safe-area-inset-bottom))] lg:mt-0 lg:justify-center lg:rounded-none lg:p-12">
        <div className="flex w-full max-w-sm flex-col text-center lg:my-auto">
          <Image src={LOGO} alt="Logo Hoya" width={72} height={72} priority className="mx-auto mb-2 size-16 object-contain lg:hidden" />
          <h1 className="text-2xl font-black tracking-tight lg:text-4xl">Bienvenue</h1>
          <p className="mt-2 text-sm text-base-content/60 lg:text-base">Connectez-vous avec Gmail. Aucun mot de passe à retenir.</p>

          <div className="mt-6 lg:mt-8">
            {erreur && <div role="alert" className="alert alert-error alert-soft mb-4 rounded-2xl text-sm">{erreur}</div>}
            <div className="relative" aria-busy={envoi}>
              <div ref={boutonRef} className="flex min-h-11 w-full justify-center [color-scheme:light]" />
              {envoi && (
                <div className="absolute inset-0 grid place-items-center bg-base-100/90">
                  <span className="loading loading-spinner" aria-label="Connexion en cours" />
                </div>
              )}
            </div>
          </div>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-base-content/50">
            <ShieldCheck className="size-4 shrink-0" aria-hidden="true" /> Connexion sécurisée par Google
          </p>
        </div>
        <p className="pt-6 text-xs text-base-content/40">© {new Date().getFullYear()} Hoya</p>
      </section>
    </main>
  );
}