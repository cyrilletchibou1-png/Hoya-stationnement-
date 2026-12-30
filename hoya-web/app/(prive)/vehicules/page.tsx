"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { get, post } from "@/lib/api";

type Vehicule = { id: number; plaque: string; par_defaut: boolean };
type Liste = { vehicules: Vehicule[] };

export default function Page() {
  const [liste, setListe] = useState<Vehicule[] | null>(null);
  const [erreur, setErreur] = useState("");
  const [aSupprimer, setASupprimer] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    get<Liste>("vehicules/").then((d) => setListe(d.vehicules)).catch((e) => setErreur(e.message));
  }, []);

  async function agir(chemin: string, corps?: object) {
    setErreur("");
    setEnvoi(true);
    try {
      setListe((await post<Liste>(chemin, corps)).vehicules);
      setASupprimer(null);
      return true;
    } catch (e) {
      setErreur((e as Error).message);
      return false;
    } finally {
      setEnvoi(false);
    }
  }

  async function ajouter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulaire = e.currentTarget;
    if (await agir("vehicules/", Object.fromEntries(new FormData(formulaire)))) formulaire.reset();
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4 lg:py-10">
      <div>
        <Link href="/profil" className="link link-hover text-xs text-base-content/60">← Profil</Link>
        <h1 className="mt-1 text-lg font-bold lg:text-2xl">Mes véhicules</h1>
      </div>

      <form onSubmit={ajouter} className="join w-full">
        <input name="plaque" required minLength={3} maxLength={15} placeholder="LT 123 AB"
          aria-label="Plaque du véhicule" className="input join-item w-full uppercase" />
        <button disabled={envoi} className="btn btn-primary join-item">Ajouter</button>
      </form>

      {erreur && <div role="alert" className="alert alert-error alert-soft text-sm">{erreur}</div>}
      {liste === null && !erreur && <span className="loading loading-spinner" />}
      {liste?.length === 0 && (
        <p className="rounded-3xl border border-dashed border-base-300 p-6 text-center text-sm text-base-content/60">
          Ajoutez votre plaque pour ne plus la saisir à chaque stationnement.
        </p>
      )}

      {!!liste?.length && (
        <ul className="divide-y divide-base-200 rounded-3xl border border-base-300 bg-base-100 px-4">
          {liste.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-2 py-3">
              <span className="rounded-lg border-2 border-base-content px-3 py-1 font-black tracking-widest">{v.plaque}</span>
              {v.par_defaut && <span className="badge badge-primary badge-sm">Par défaut</span>}
              <span className="ml-auto flex gap-1">
                {aSupprimer === v.id ? (
                  <>
                    <button disabled={envoi} className="btn btn-secondary btn-xs" onClick={() => agir(`vehicules/${v.id}/supprimer/`)}>Confirmer</button>
                    <button className="btn btn-ghost btn-xs" onClick={() => setASupprimer(null)}>Annuler</button>
                  </>
                ) : (
                  <>
                    {!v.par_defaut && (
                      <button disabled={envoi} className="btn btn-ghost btn-xs" onClick={() => agir(`vehicules/${v.id}/defaut/`)}>Par défaut</button>
                    )}
                    <button className="btn btn-ghost btn-xs text-secondary" onClick={() => setASupprimer(v.id)}>Supprimer</button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
