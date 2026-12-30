"use client";

import { useEffect } from "react";

// Indique au CSS le sens du défilement, et s’il est en cours
export default function TraceDefilement() {
  useEffect(() => {
    const racine = document.documentElement;
    let dernier = window.scrollY;
    let arret: number | undefined;
    const suivre = () => {
      const y = window.scrollY;
      if (y === dernier) return;
      racine.dataset.sens = y > dernier ? "bas" : "haut";
      racine.dataset.defile = "";
      dernier = y;
      window.clearTimeout(arret);
      arret = window.setTimeout(() => delete racine.dataset.defile, 180);
    };
    window.addEventListener("scroll", suivre, { passive: true });
    return () => {
      window.removeEventListener("scroll", suivre);
      window.clearTimeout(arret);
      delete racine.dataset.defile;
      delete racine.dataset.sens;
    };
  }, []);
  return null;
}