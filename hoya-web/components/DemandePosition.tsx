"use client";

import { LocateFixed, MapPin, Navigation, SquareParking } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const ATOUTS = [
  { Icone: SquareParking, texte: "Voir les parkings les plus proches" },
  { Icone: MapPin, texte: "Connaître la distance avant de partir" },
  { Icone: Navigation, texte: "Tracer votre itinéraire" },
];

const lire = (cle: string, session = false) => {
  try { return (session ? sessionStorage : localStorage).getItem(cle); } catch { return null; }
};
const ecrire = (cle: string, valeur: string, session = false) => {
  try { (session ? sessionStorage : localStorage).setItem(cle, valeur); } catch {}
};

// Demande la position à l’entrée dans l’application.
// Les pages ne sont affichées qu’après la réponse : le navigateur ne demande rien avant.
export default function DemandePosition({ children }: { children: React.ReactNode }) {
  const [etat, setEtat] = useState<"verification" | "demande" | "refus" | "pret">("verification");
  const [recherche, setRecherche] = useState(false);
  const [erreur, setErreur] = useState("");
  const fenetre = useRef<HTMLDialogElement>(null);

  function capturer(silencieux = false) {
    setRecherche(true);
    setErreur("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        ecrire("positionAcceptee", "oui");
        // Dernière position connue, lisible par vos autres pages pendant la visite
        ecrire("position", JSON.stringify({ lat: coords.latitude, lon: coords.longitude, precision: coords.accuracy }), true);
        setRecherche(false);
        setEtat("pret");
      },
      (e) => {
        setRecherche(false);
        if (e.code === 1) return setEtat("refus");
        if (silencieux) return setEtat("pret");
        setErreur("Position introuvable. Activez le GPS et réessayez.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function plusTard() {
    ecrire("positionPlusTard", "oui", true);
    setEtat("pret");
  }

  useEffect(() => {
    if (!navigator.geolocation || lire("positionPlusTard", true)) { setEtat("pret"); return; }
    const decider = (autorisation?: PermissionState) => {
      if (autorisation === "granted") { setEtat("pret"); capturer(true); }
      else if (autorisation === "denied") setEtat("refus");
      // Certains navigateurs ne disent pas si c’est déjà accepté : on s’en souvient
      else if (lire("positionAcceptee")) { setEtat("pret"); capturer(true); }
      else setEtat("demande");
    };
    if (!navigator.permissions) { decider(); return; }
    navigator.permissions.query({ name: "geolocation" }).then((p) => decider(p.state), () => decider());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ouverte = etat === "demande" || etat === "refus";
  useEffect(() => {
    if (ouverte && !fenetre.current?.open) fenetre.current?.showModal();
  }, [ouverte]);

  if (etat === "pret") return <>{children}</>;
  if (!ouverte) return null;

  return (
    <dialog ref={fenetre} aria-labelledby="titre-position" onCancel={(e) => { e.preventDefault(); plusTard(); }}
      className="modal modal-bottom sm:modal-middle !transition-none">
      <div className="modal-box w-full max-w-none p-6 sm:max-w-sm text-center !shadow-none !transition-none sm:rounded-2xl">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-base-200">
          <LocateFixed className="size-6" aria-hidden="true" />
        </span>
        <h2 id="titre-position" className="mt-4 text-xl font-semibold tracking-tight">
          {etat === "refus" ? "Localisation bloquée" : "Où êtes-vous ?"}
        </h2>
        <p className="mt-2 text-sm text-base-content/60">
          {etat === "refus"
            ? "Autorisez la position pour ce site dans les réglages de votre navigateur, puis réessayez."
            : "Activez votre position pour vous garer plus vite."}
        </p>

        {etat === "demande" && (
          <ul className="mt-4 space-y-2 text-left text-sm">
            {ATOUTS.map(({ Icone, texte }) => (
              <li key={texte} className="flex items-center gap-3">
                <Icone className="size-4 shrink-0 text-base-content/55" aria-hidden="true" />{texte}
              </li>
            ))}
          </ul>
        )}

        {erreur && <p role="alert" className="mt-4 text-sm text-error">{erreur}</p>}

        <button type="button" onClick={() => capturer()} disabled={recherche} className="btn btn-primary btn-block mt-6 h-11 text-sm">
          {recherche ? "Recherche de votre position…" : etat === "refus" ? "Réessayer" : "Activer ma position"}
        </button>
        <button type="button" onClick={plusTard} className="btn btn-ghost btn-block mt-2 h-11 text-sm font-medium">Plus tard</button>
        <p className="mt-2 text-xs text-base-content/60">Vous pouvez la désactiver à tout moment.</p>
      </div>
    </dialog>
  );
}