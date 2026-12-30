"use client";

import { useState } from "react";
import type { Profil } from "@/lib/api";

export default function Avatar({ profil, className = "size-11" }: { profil: Profil; className?: string }) {
  const [echec, setEchec] = useState(false);
  const initiale = (profil.nom || profil.email).charAt(0).toUpperCase();

  // Sans photo, ou si elle ne charge pas : l'initiale
  if (!profil.photo || echec) {
    return (
      <span className={`grid shrink-0 place-items-center rounded-full bg-neutral font-bold text-neutral-content ${className}`}>
        {initiale}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profil.photo} alt="" referrerPolicy="no-referrer" onError={() => setEchec(true)}
      className={`shrink-0 rounded-full object-cover ring-2 ring-primary ${className}`} />
  );
}
