"use client";

import { useSyncExternalStore } from "react";
import { get } from "@/lib/api";

type Ticket = { debut: string; fin: string; annule?: boolean };

// Une seule lecture du serveur, même si la pastille est affichée à plusieurs endroits
let tickets: Ticket[] = [];
let nombre = 0;
let arreter: (() => void) | null = null;
const abonnes = new Set<() => void>();

function compter() {
  const maintenant = Date.now();
  const n = tickets.filter((t) => !t.annule && Date.parse(t.debut) <= maintenant && maintenant < Date.parse(t.fin)).length;
  if (n !== nombre) {
    nombre = n;
    abonnes.forEach((a) => a());
  }
}

async function charger() {
  try {
    const d = await get<{ tickets?: Ticket[] }>("tickets/");
    // La réponse arrive peut-être après la déconnexion
    if (!abonnes.size) return;
    tickets = d.tickets ?? [];
    compter();
  } catch {
    // Serveur injoignable : on garde le dernier nombre connu
  }
}

function demarrer() {
  const auRetour = () => { if (document.visibilityState === "visible") charger(); };
  const lecture = setInterval(auRetour, 60000);
  // Entre deux lectures, un ticket qui expire sort du compte
  const horloge = setInterval(compter, 1000);
  document.addEventListener("visibilitychange", auRetour);
  window.addEventListener("hoya:tickets", charger);
  charger();
  return () => {
    clearInterval(lecture);
    clearInterval(horloge);
    document.removeEventListener("visibilitychange", auRetour);
    window.removeEventListener("hoya:tickets", charger);
    tickets = [];
    nombre = 0;
  };
}

function abonner(a: () => void) {
  abonnes.add(a);
  arreter ??= demarrer();
  return () => {
    abonnes.delete(a);
    if (!abonnes.size) { arreter?.(); arreter = null; }
  };
}

// À placer dans un parent « relative », autour de l’icône
export default function BadgeTickets() {
  const n = useSyncExternalStore(abonner, () => nombre, () => 0);
  if (!n) return null;
  return (
    <span className="pointer-events-none absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-secondary px-1 text-[10px] font-bold leading-none text-secondary-content ring-2 ring-base-100">
      <span aria-hidden="true">{n > 9 ? "9+" : n}</span>
      <span className="sr-only">, {n} en cours</span>
    </span>
  );
}