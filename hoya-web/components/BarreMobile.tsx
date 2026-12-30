"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type Lien = { href: string; label: string; icone: string };

const HAUTEUR = 76;
const MARGE = 20;

// Contour de la barre, avec l'encoche centrée sur c
function contour(l: number, c: number) {
  const g = Math.max(0, Math.min(20, c - 48));
  const d = Math.max(0, Math.min(20, l - c - 48));
  return `M0 ${g}Q0 0 ${g} 0H${c - 48}C${c - 34} 0 ${c - 36} 6 ${c - 34} 12C${c - 29} 30 ${c - 16} 40 ${c} 40` +
    `C${c + 16} 40 ${c + 29} 30 ${c + 34} 12C${c + 36} 6 ${c + 34} 0 ${c + 48} 0H${l - d}Q${l} 0 ${l} ${d}` +
    `V${HAUTEUR - 20}Q${l} ${HAUTEUR} ${l - 20} ${HAUTEUR}H20Q0 ${HAUTEUR} 0 ${HAUTEUR - 20}Z`;
}

const encoche = (c: number) =>
  `M${c - 37} 3C${c - 36} 27 ${c - 19} 40 ${c} 40C${c + 19} 40 ${c + 36} 27 ${c + 37} 3`;

export default function BarreMobile({ liens }: { liens: Lien[] }) {
  const chemin = usePathname();
  // Les sous-pages du profil gardent « Profil » actif
  const section = chemin.startsWith("/vehicules") ? "/profil" : chemin;
  const boite = useRef<HTMLElement>(null);
  const [largeur, setLargeur] = useState(0);
  const actif = Math.max(0, liens.findIndex((l) => section.startsWith(l.href)));
  const centre = MARGE + ((actif + 0.5) * (largeur - 2 * MARGE)) / liens.length;

  useEffect(() => {
    const observateur = new ResizeObserver(([e]) => setLargeur(e.contentRect.width));
    if (boite.current) observateur.observe(boite.current);
    return () => observateur.disconnect();
  }, []);

  return (
    <nav ref={boite} aria-label="Navigation principale"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 lg:hidden"
      style={{ height: HAUTEUR }}>
      {largeur > 0 && (
        <>
          <svg width={largeur} height={HAUTEUR} aria-hidden="true"
            className="absolute inset-0 overflow-visible drop-shadow-[0_4px_12px_rgb(0_0_0/0.18)]">
            <path d={contour(largeur, centre)} className="fill-base-100 transition-[d] duration-300" style={{ d: `path("${contour(largeur, centre)}")` }} />
            <path d={encoche(centre)} fill="none" strokeWidth="5" strokeLinecap="round"
              className="stroke-primary transition-[d] duration-300" style={{ d: `path("${encoche(centre)}")` }} />
          </svg>
          <span aria-hidden="true" style={{ left: centre - 29 }}
            className="absolute -top-7 size-[58px] rounded-full bg-base-100 shadow-md transition-[left] duration-300" />
        </>
      )}

      <ul className="relative flex h-full" style={{ paddingInline: MARGE }}>
        {liens.map((l, i) => (
          <li key={l.href} className="flex-1">
            <Link href={l.href} aria-current={i === actif ? "page" : undefined}
              className="relative flex h-full flex-col items-center">
              <svg viewBox="0 0 24 24" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                className={`absolute transition-all duration-300 ${i === actif
                  ? "-top-[15px] size-8 fill-primary/60 stroke-base-content"
                  : "top-4 size-6 fill-none stroke-base-content/55"}`}>
                <path d={l.icone} />
              </svg>
              <span className={`absolute bottom-3 text-xs ${i === actif ? "font-bold" : "text-base-content/60"}`}>
                {l.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
