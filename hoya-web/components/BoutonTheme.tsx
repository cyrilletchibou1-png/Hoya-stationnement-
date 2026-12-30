"use client";

import { useSyncExternalStore } from "react";

// Le thème affiché : choix enregistré, sinon réglage de l'appareil
function estSombre() {
  const choix = document.documentElement.dataset.theme;
  return choix ? choix === "hoya-dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

function suivre(rafraichir: () => void) {
  const observateur = new MutationObserver(rafraichir);
  observateur.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const systeme = matchMedia("(prefers-color-scheme: dark)");
  systeme.addEventListener("change", rafraichir);
  return () => {
    observateur.disconnect();
    systeme.removeEventListener("change", rafraichir);
  };
}

const SOLEIL = "M12 2v2m0 16v2M4 12H2m20 0h-2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0";
const LUNE = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z";

export default function BoutonTheme({ avecTexte = false, className = "" }: { avecTexte?: boolean; className?: string }) {
  const sombre = useSyncExternalStore(suivre, estSombre, () => false);

  function choisir(theme: "hoya" | "hoya-dark") {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("theme", theme); } catch {}
  }

  const choix = [
    { theme: "hoya", nom: "Clair", icone: SOLEIL, actif: !sombre },
    { theme: "hoya-dark", nom: "Sombre", icone: LUNE, actif: sombre },
  ] as const;

  return (
    <div role="group" aria-label="Choisir le thème"
      className={`flex gap-1 rounded-full border border-base-300 bg-base-200 p-1 ${className}`}>
      {choix.map((c) => (
        <button key={c.theme} type="button" onClick={() => choisir(c.theme)} aria-pressed={c.actif}
          aria-label={`Thème ${c.nom.toLowerCase()}`}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full text-sm  transition-colors ${
            avecTexte ? "px-3 py-2" : "size-9"} ${
            c.actif ? "bg-primary text-primary-content shadow" : "text-base-content/60 hover:bg-base-100"}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
            strokeLinejoin="round" className="size-5" aria-hidden="true">
            <path d={c.icone} />
          </svg>
          {avecTexte && c.nom}
        </button>
      ))}
    </div>
  );
}
