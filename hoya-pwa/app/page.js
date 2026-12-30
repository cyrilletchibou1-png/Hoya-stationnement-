"use client";
import { useEffect, useState } from "react";
import Carte from "./Carte";

const FORFAITS = { HEURE: ["heures", 23], JOUR: ["jours", 31], MOIS: ["mois", 12] };
const heure = (d) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Douala" });

async function appel(url, corps) {
  const r = await fetch(url, corps === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.erreur || "Le service ne répond pas. Réessayez.");
  return data;
}

export default function Accueil() {
  const [zones, setZones] = useState([]);
  const [tarifs, setTarifs] = useState({});
  const [zone, setZone] = useState(null);
  const [plaque, setPlaque] = useState("");
  const [forfait, setForfait] = useState("HEURE");
  const [quantite, setQuantite] = useState(1);
  const [ticket, setTicket] = useState(null);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js");
    appel("/api/client/zones/")
      .then((d) => { setZones(d.features); setTarifs(d.tarifs); })
      .catch((e) => setErreur(e.message));
    try {
      const ref = localStorage.getItem("ticket");
      if (ref) appel(`/api/client/tickets/${ref}/`).then(setTicket).catch(() => {});
    } catch {}
  }, []);

  async function agir(action) {
    setErreur(""); setEnvoi(true);
    try {
      const t = await action();
      setTicket(t);
      try { localStorage.setItem("ticket", t.reference); } catch {}
    } catch (e) { setErreur(e.message); }
    setEnvoi(false);
  }

  function nouveau() {
    setTicket(null);
    try { localStorage.removeItem("ticket"); } catch {}
  }

  const choisie = zones.find((z) => z.properties.id === zone)?.properties;
  const expire = ticket?.fin && new Date(ticket.fin) < new Date();

  return (
    <main>
      <header><span className="p">P</span><h1>Hoya</h1></header>
      <Carte zones={zones} choisie={zone} onChoisir={setZone} />
      <section className="panneau">
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {ticket ? (
          <>
            <p className="plaque">{ticket.plaque}</p>
            <h2>{ticket.statut !== "PAYE" ? "En attente de paiement" : expire ? "Délai dépassé" : `Valable jusqu’au ${heure(ticket.fin)}`}</h2>
            <p>Zone {ticket.zone}, {ticket.montant} FCFA</p>
            {ticket.reference_paiement && <p className="ref">Paiement {ticket.reference_paiement}</p>}
            {ticket.statut === "EN_ATTENTE" && (
              <button disabled={envoi} onClick={() => agir(() => appel(`/api/client/tickets/${ticket.reference}/payer-simule/`, {}))}>
                Simuler le paiement
              </button>
            )}
            <button className="second" onClick={nouveau}>Nouveau ticket</button>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); agir(() => appel("/api/client/tickets/", { plaque, zone, forfait, quantite })); }}>
            <label>Zone
              <select required value={zone ?? ""} onChange={(e) => setZone(Number(e.target.value))}>
                <option value="" disabled>Choisissez sur la carte ou ici</option>
                {zones.map(({ properties: z }) => <option key={z.id} value={z.id}>{z.nom} ({z.quartier})</option>)}
              </select>
            </label>
            <label>Plaque du véhicule
              <input required minLength={3} value={plaque} onChange={(e) => setPlaque(e.target.value.toUpperCase())} placeholder="LT 123 AB" />
            </label>
            <div className="duo">
              <label>Forfait
                <select value={forfait} onChange={(e) => { setForfait(e.target.value); setQuantite(1); }}>
                  <option value="HEURE">À l’heure</option><option value="JOUR">À la journée</option><option value="MOIS">Au mois</option>
                </select>
              </label>
              <label>Nombre de {FORFAITS[forfait][0]}
                <input type="number" required min={1} max={FORFAITS[forfait][1]} value={quantite} onChange={(e) => setQuantite(Number(e.target.value))} />
              </label>
            </div>
            <button disabled={envoi || !choisie}>Créer le ticket, {(tarifs[forfait] || 0) * quantite} FCFA</button>
          </form>
        )}
      </section>
    </main>
  );
}
