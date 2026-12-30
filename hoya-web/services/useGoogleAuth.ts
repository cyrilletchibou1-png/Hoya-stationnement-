"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { post, type Profil } from "@/lib/api";

declare global {
  interface Window {
    google?: { accounts: { id: {
      initialize(o: { client_id: string; callback: (r: { credential: string }) => void }): void;
      renderButton(el: HTMLElement, o: Record<string, string | number>): void;
    } } };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/**
 * Inscription et connexion Google : le serveur crée le compte
 * au premier passage, puis connecte le même compte ensuite.
 */
export function useGoogleAuth() {
  const router = useRouter();
  const boutonRef = useRef<HTMLDivElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(CLIENT_ID ? "" : "Identifiant client Google manquant (.env.local).");

  const envoyer = useCallback(async ({ credential }: { credential: string }) => {
    setErreur("");
    setEnvoi(true);
    try {
      const profil = await post<Profil>("auth/google/", { credential });
      router.push(profil.role === "agent" ? "/agent/" : "/home/");
    } catch (err) {
      setErreur((err as Error).message);
      setEnvoi(false);
    }
  }, [router]);

  /** À appeler quand le script Google est chargé. */
  const preparer = useCallback(() => {
    if (!CLIENT_ID || !window.google || !boutonRef.current) return;
    window.google.accounts.id.initialize({ client_id: CLIENT_ID, callback: envoyer });
    window.google.accounts.id.renderButton(boutonRef.current, {
      theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 320, locale: "fr",
    });
  }, [envoyer]);

  return { boutonRef, preparer, envoi, erreur };
}
