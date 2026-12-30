"use client";

import { useRouter } from "next/navigation";
import { post } from "@/lib/api";

export default function Deconnexion() {
  const router = useRouter();

  async function quitter() {
    await post("auth/deconnexion/");
    router.replace("/connexion/");
    router.refresh();
  }

  // Texte sur mobile, icône seule sur grand écran
  return (
    <button className="btn btn-ghost btn-sm lg:btn-circle lg:btn-md" onClick={quitter} title="Se déconnecter">
      <span className="lg:sr-only">Se déconnecter</span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
        strokeLinejoin="round" className="hidden size-6 lg:block" aria-hidden="true">
        <path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9" />
      </svg>
    </button>
  );
}