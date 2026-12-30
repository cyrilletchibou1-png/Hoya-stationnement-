"use client";

import { useState, type FormEvent } from "react";

type Resultat = { plaque: string; en_regle: boolean; zone: string | null };

export default function VerifierPlaque() {
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [erreur, setErreur] = useState("");

  async function verifier(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const plaque = String(new FormData(e.currentTarget).get("plaque"));
    setResultat(null);
    setErreur("");
    try {
      const r = await fetch(`/api/agent/verifier/${encodeURIComponent(plaque)}/`, { cache: "no-store" });
      const data = await r.json();
      if (!r.ok) setErreur(data.erreur ?? "Accès refusé.");
      else setResultat(data);
    } catch {
      setErreur("API des agents injoignable. Vérifiez le VPN.");
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Contrôle d’un véhicule</h1>
      <form onSubmit={verifier} className="join w-full">
        <input name="plaque" required placeholder="LT 123 AB" className="input join-item w-full uppercase" />
        <button className="btn btn-primary join-item">Vérifier</button>
      </form>
      {erreur && <div role="alert" className="alert alert-error">{erreur}</div>}
      {resultat && (
        <div className={`alert ${resultat.en_regle ? "alert-success" : "alert-warning"}`}>
          {resultat.plaque} : {resultat.en_regle ? `en règle, zone ${resultat.zone}` : "aucun ticket valide"}
        </div>
      )}
    </main>
  );
}
