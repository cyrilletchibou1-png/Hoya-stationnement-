"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import BadgeTickets from "@/components/BadgeTickets";
import BoutonTheme from "@/components/BoutonTheme";
import BarreMobile from "@/components/BarreMobile";
import Deconnexion from "@/components/Deconnexion";
import DemandePosition from "@/components/DemandePosition";
import type { Profil } from "@/lib/api";

const LIENS = [
  { href: "/home", label: "Accueil", icone: "M3 11 12 3l9 8M5 10v10h14V10" },
  { href: "/stationnement", label: "Stationner", icone: "M5 3h14v18H5zM10 17V7h3a3 3 0 0 1 0 6h-3" },
  { href: "/tickets", label: "Tickets", icone: "M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 6v12" },
  { href: "/historique", label: "Historique", icone: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" },
  { href: "/profil", label: "Profil", icone: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 8 0 0 1 16 0" },
];

export default function Navbar({ profil, children }: { profil: Profil; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  const chemin = usePathname();
  const actif = (href: string) => chemin.startsWith(href);
  const nom = profil.nom || profil.email;
  const liens = profil.role === "agent"
    ? [{ href: "/agent", label: "Contrôle", icone: "M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6zM9 12l2 2 4-4" }, ...LIENS]
    : LIENS;

  // L’action principale du rôle est la seule en couleur de marque
  const principal = profil.role === "agent" ? "/agent" : "/stationnement";
  // La réservation a sa propre barre d’actions en bas : on évite d’en empiler deux
  const reservation = chemin.startsWith("/stationnement");
  const fermer = () => setOuvert(false);

  return (
    <div className="drawer lg:drawer-open">
      <input id="menu" type="checkbox" className="drawer-toggle" checked={ouvert}
        onChange={(e) => setOuvert(e.target.checked)} />

      <div className="drawer-content">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-base-200 bg-base-100 px-2 lg:hidden">
          <label htmlFor="menu" aria-label="Ouvrir le menu" className="btn btn-square btn-ghost">
            <Menu className="size-5" />
          </label>
          <Link href="/home" className="flex flex-1 items-center gap-2">
            <Image src="/logo.png" alt="" width={28} height={28} className="size-7 rounded-lg object-contain" />
            <span className="text-base font-semibold">Hoya</span>
          </Link>
          <BoutonTheme />
        </header>
        <div className={reservation ? "" : "pb-28 lg:pb-0"}>
          <DemandePosition>{children}</DemandePosition>
        </div>
        {!reservation && <BarreMobile liens={liens} />}
      </div>

      <div className="drawer-side z-40">
        <label htmlFor="menu" aria-label="Fermer le menu" className="drawer-overlay" />
        <aside className="flex min-h-full w-72 flex-col border-r border-base-200 bg-base-100 p-4 lg:w-24 lg:items-center lg:px-2">
          <div className="mb-6 flex w-full items-center justify-between lg:justify-center">
            <Link href="/home" onClick={fermer} className="flex items-center gap-2 px-2 lg:px-0">
              <Image src="/logo.png" alt="" width={36} height={36} className="size-9 rounded-xl object-contain" />
              <span className="text-base font-semibold lg:sr-only">Hoya</span>
            </Link>
            <button type="button" onClick={fermer} aria-label="Fermer le menu" className="btn btn-square btn-ghost lg:hidden">
              <X className="size-5" />
            </button>
          </div>

          <nav aria-label="Navigation principale" className="w-full">
            <ul className="flex flex-col gap-1">
              {liens.map((l) => {
                const ici = actif(l.href);
                const marque = l.href === principal;
                return (
                  <li key={l.href}>
                    <Link href={l.href} onClick={fermer} aria-current={ici ? "page" : undefined}
                      className={`group flex h-11 items-center gap-3 rounded-xl px-2 text-sm lg:h-auto lg:flex-col lg:gap-1 lg:px-0 lg:py-2 lg:text-xs ${ici ? "bg-base-200 font-semibold lg:bg-transparent" : "text-base-content/60 hover:bg-base-200 hover:text-base-content lg:hover:bg-transparent"}`}>
                      <span className={`relative grid size-8 shrink-0 place-items-center rounded-lg lg:h-8 lg:w-14 lg:rounded-full ${marque ? "bg-primary text-primary-content" : ici ? "lg:bg-base-200" : "lg:group-hover:bg-base-200"}`}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                          strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
                          <path d={l.icone} />
                        </svg>
                        {l.href === "/tickets" && <BadgeTickets />}
                      </span>
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-auto w-full border-t border-base-200 pt-4 lg:flex lg:flex-col lg:items-center">
            <BoutonTheme className="mb-4 hidden lg:flex lg:flex-col [&>button]:flex-none" />
            <Link href="/profil" onClick={fermer} title={nom} className="mb-3 flex items-center gap-3 rounded-xl p-2 hover:bg-base-200">
              <Avatar profil={profil} />
              <span className="min-w-0 lg:sr-only">
                <span className="block truncate text-sm font-semibold">{nom}</span>
                <span className="block truncate text-xs text-base-content/60">{profil.email}</span>
              </span>
            </Link>
            <Deconnexion />
          </div>
        </aside>
      </div>
    </div>
  );
}