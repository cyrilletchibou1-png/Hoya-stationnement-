"use client";

import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

type Invite = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function InstallerApp() {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [ios, setIos] = useState(false);
  const [ferme, setFerme] = useState(false);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    // Déjà ouverte comme application : rien à proposer
    if (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return;
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const proposer = (e: Event) => { e.preventDefault(); setInvite(e as Invite); };
    const installee = () => { setInvite(null); setFerme(true); };
    window.addEventListener("beforeinstallprompt", proposer);
    window.addEventListener("appinstalled", installee);
    return () => {
      window.removeEventListener("beforeinstallprompt", proposer);
      window.removeEventListener("appinstalled", installee);
    };
  }, []);

  if (ferme || (!invite && !ios)) return null;

  async function installer() {
    await invite?.prompt();
    await invite?.userChoice;
    setInvite(null);
  }

  return (
    <div role="dialog" aria-label="Installer l’application"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-base-300 bg-base-100 p-3 shadow-xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icone-192.png" alt="" className="size-10 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Installer Hoya</p>
        <p className="text-xs text-base-content/60">
          {invite ? "Accès direct depuis votre écran d’accueil." : <>Dans Safari : <Share className="inline size-3.5" /> puis « Sur l’écran d’accueil ».</>}
        </p>
      </div>
      {invite && (
        <button type="button" onClick={installer} className="btn btn-primary btn-sm rounded-full">
          <Download className="size-4" />Installer
        </button>
      )}
      <button type="button" onClick={() => setFerme(true)} aria-label="Fermer" className="btn btn-ghost btn-circle btn-sm"><X className="size-4" /></button>
    </div>
  );
}
