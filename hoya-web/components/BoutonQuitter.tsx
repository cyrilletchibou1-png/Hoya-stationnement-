"use client";

import { useRouter } from "next/navigation";
import { post } from "@/lib/api";

export default function BoutonQuitter() {
  const router = useRouter();

  async function quitter() {
    await post("auth/deconnexion/");
    router.replace("/connexion/");
    router.refresh();
  }

  return (
    <button onClick={quitter} className="btn btn-outline btn-secondary btn-block rounded-full">
      Se déconnecter
    </button>
  );
}
