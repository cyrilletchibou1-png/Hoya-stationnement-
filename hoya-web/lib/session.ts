import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Profil } from "@/lib/api";

const API = process.env.API_URL ?? "http://127.0.0.1:8000";

// Un seul appel à Django par affichage, partagé entre le layout et la page
export const getProfil = cache(async (): Promise<Profil> => {
  const reponse = await fetch(`${API}/api/client/auth/moi/`, {
    headers: { cookie: (await cookies()).toString() },
    cache: "no-store",
  });
  if (reponse.status === 401) redirect("/connexion/");
  if (!reponse.ok) throw new Error("Impossible de vérifier la connexion.");
  return reponse.json();
});
