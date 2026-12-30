"use client";

import { ArrowLeft, CalendarClock, Car, Check, ChevronDown, Copy, Download, Navigation, RefreshCw, RotateCcw, Search, Share2, ShieldCheck, SlidersHorizontal, Ticket, TicketX, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { get, post } from "@/lib/api";
import BadgeTickets from "@/components/BadgeTickets";

// Forme renvoyée par GET tickets/
type Element = {
  id: number;
  numero?: string | null;
  zone_id?: number;
  zone: string;
  quartier: string;
  type_zone: "VOIRIE" | "HORS_VOIRIE";
  place?: number | null;
  plaque: string;
  debut: string;
  fin: string;
  arriver_avant?: string;
  montant: number | null;
  paye?: boolean;
  annule?: boolean;
  lat?: number;
  lon?: number;
};
type Donnees = { reservations: Element[]; tickets: Element[] };
type Onglet = keyof Donnees;
type Etat = "cours" | "venir" | "fini" | "annule";

const NOMS_ETAT: Record<Etat, string> = { cours: "En cours", venir: "À venir", fini: "Terminé", annule: "Annulé" };
const VIDE = { statut: "actuels", type: "", plaque: "", du: "", au: "", tri: "date" };

const deux = (n: number) => String(n).padStart(2, "0");
const jourDe = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
const quand = (d: string) => new Date(d).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const heure = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const fcfa = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("fr-FR")} FCFA`);
const nomType = (t: string) => (t === "VOIRIE" ? "Sur voirie" : "Parking");
const sansAccent = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\s-]/g, "");
const duree = (ms: number) => {
  const min = Math.max(1, Math.round(ms / 60000));
  const h = Math.floor(min / 60);
  if (h >= 24) return `${Math.floor(h / 24)} j ${h % 24} h`;
  return h ? `${h} h ${deux(min % 60)}` : `${min} min`;
};

// Compte à rebours à la seconde : « 1 h 05 min 09 s »
const chrono = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const j = Math.floor(t / 86400);
  const h = Math.floor(t / 3600) % 24;
  const min = Math.floor(t / 60) % 60;
  return `${j ? `${j} j ` : ""}${j || h ? `${h} h ` : ""}${deux(min)} min ${deux(t % 60)} s`;
};

// L’état se déduit des dates, pour rester juste sans recharger la page
function etatDe(e: Element, maintenant: number): Etat {
  if (e.annule) return "annule";
  if (maintenant >= new Date(e.fin).getTime()) return "fini";
  return maintenant < new Date(e.debut).getTime() ? "venir" : "cours";
}
// Annulable tant que le stationnement n’a pas commencé ou que le délai d’arrivée court encore
const annulable = (e: Element, maintenant: number) =>
  ["cours", "venir"].includes(etatDe(e, maintenant)) &&
  (new Date(e.debut).getTime() > maintenant || (!!e.arriver_avant && new Date(e.arriver_avant).getTime() > maintenant));

const bouton = "btn h-10 border-0 bg-base-200 text-sm font-medium hover:bg-base-300 lg:h-8";
const puce = (actif: boolean) => `h-10 cursor-pointer rounded-full px-3.5 text-sm font-medium lg:h-8 lg:px-3 ${actif ? "bg-neutral text-neutral-content" : "bg-base-200 hover:bg-base-300"}`;
const champ = "h-11 w-full border-0 bg-base-200 text-base lg:h-9 lg:text-sm";

export default function Page() {
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [onglet, setOnglet] = useState<Onglet>("reservations");
  const [texte, setTexte] = useState("");
  const [filtres, setFiltres] = useState(VIDE);
  const [ouvert, setOuvert] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const [aAnnuler, setAAnnuler] = useState<number | null>(null);
  const [controle, setControle] = useState<Element | null>(null);
  const [charge, setCharge] = useState(false);
  const [actualise, setActualise] = useState<Date | null>(null);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const fenetre = useRef<HTMLDialogElement>(null);

  const charger = useCallback(async () => {
    setCharge(true);
    try {
      const d = await get<Donnees>("tickets/");
      setDonnees({ reservations: d.reservations ?? [], tickets: d.tickets ?? [] });
      setActualise(new Date());
      setErreur("");
    } catch (e) {
      setErreur(e instanceof Error && !(e instanceof TypeError) ? e.message : "Serveur injoignable. Vérifiez votre connexion.");
    } finally {
      setCharge(false);
    }
  }, []);

  useEffect(() => {
    charger();
    const horloge = setInterval(() => setMaintenant(Date.now()), 1000);
    const actualisation = setInterval(charger, 60000);
    return () => { clearInterval(horloge); clearInterval(actualisation); };
  }, [charger]);

  useEffect(() => {
    if (controle && !fenetre.current?.open) fenetre.current?.showModal();
  }, [controle]);

  const changer = (f: Partial<typeof VIDE>) => setFiltres((a) => ({ ...a, ...f }));
  const toutes = donnees?.[onglet] ?? [];
  const plaques = [...new Set(toutes.map((e) => e.plaque))].sort();
  const liste = toutes
    .filter((e) => {
      const s = etatDe(e, maintenant);
      const jour = jourDe(new Date(e.debut));
      return (filtres.statut === "tous" || (filtres.statut === "actuels" ? s === "cours" || s === "venir" : s === filtres.statut)) &&
        (!filtres.type || e.type_zone === filtres.type) && (!filtres.plaque || e.plaque === filtres.plaque) &&
        (!filtres.du || jour >= filtres.du) && (!filtres.au || jour <= filtres.au) &&
        sansAccent(`${e.zone} ${e.quartier} ${e.plaque} ${e.numero ?? ""}`).includes(sansAccent(texte));
    })
    .sort((a, b) => {
      if (filtres.tri === "montant") return (b.montant ?? 0) - (a.montant ?? 0);
      const ecart = new Date(a.debut).getTime() - new Date(b.debut).getTime();
      // Les stationnements actuels du plus proche au plus lointain, l’historique du plus récent au plus ancien
      return filtres.statut === "actuels" ? ecart : -ecart;
    });

  const nombre = (s: Etat) => donnees ? [...donnees.reservations, ...donnees.tickets].filter((e) => etatDe(e, maintenant) === s).length : 0;
  const ceMois = [...(donnees?.reservations ?? []), ...(donnees?.tickets ?? [])].filter((e) => !e.annule && jourDe(new Date(e.debut)).slice(0, 7) === jourDe(new Date(maintenant)).slice(0, 7));
  const actifs = [filtres.statut !== "actuels", filtres.type, filtres.plaque, filtres.du || filtres.au, filtres.tri !== "date"].filter(Boolean).length;

  function reinitialiser() {
    setFiltres(VIDE);
    setTexte("");
  }

  async function copier(contenu: string, confirmation: string) {
    try { await navigator.clipboard.writeText(contenu); setMessage(confirmation); }
    catch { setMessage("Copie impossible sur cet appareil."); }
  }

  async function partager(e: Element) {
    const resume = `${e.zone}${e.place ? `, place n° ${e.place}` : ""} · ${e.plaque}\nDu ${quand(e.debut)} au ${quand(e.fin)}${e.numero ? `\nRéférence ${e.numero}` : ""}`;
    if (!navigator.share) return copier(resume, "Détails copiés.");
    try { await navigator.share({ title: "Mon stationnement", text: resume }); } catch {}
  }

  async function annuler(id: number) {
    setAAnnuler(null);
    try {
      await post(`reservations/${id}/annuler/`);
      setMessage("Réservation annulée.");
      window.dispatchEvent(new Event("hoya:tickets"));
      await charger();
    } catch (x) {
      setMessage(x instanceof Error ? x.message : "L’annulation a échoué.");
    }
  }

  // Fichier CSV de la liste affichée, lisible dans un tableur
  function exporter() {
    const cellule = (v: unknown) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const lignes = [["Référence", "Zone", "Quartier", "Type", "Place", "Plaque", "Début", "Fin", "Montant (FCFA)", "État"],
      ...liste.map((e) => [e.numero, e.zone, e.quartier, nomType(e.type_zone), e.place, e.plaque, quand(e.debut), quand(e.fin), e.montant, NOMS_ETAT[etatDe(e, maintenant)]])];
    const url = URL.createObjectURL(new Blob(["\ufeff" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = `hoya-${onglet}.csv`;
    lien.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main style={{ "--depth": 0 } as React.CSSProperties} className="min-h-dvh bg-base-100 [&_*]:!transition-none [&_*]:shadow-none">
      <div className="mx-auto max-w-xl px-4 py-4 lg:max-w-5xl lg:px-8 lg:py-8">
        <header className="mb-4 flex items-center gap-2 lg:mb-6">
          <Link href="/home" aria-label="Retour" className="btn btn-circle btn-ghost -ml-2 size-10"><ArrowLeft className="size-5" /></Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">Mes tickets</h1>
            <p className="text-xs text-base-content/60">{actualise ? `Actualisé à ${heure(actualise)}` : "Chargement…"}</p>
          </div>
          <Link href="/stationnement" className="btn btn-primary mr-2 hidden h-9 text-sm lg:inline-flex">Réserver une place</Link>
          <button type="button" onClick={charger} disabled={charge} aria-label="Actualiser" className="btn btn-circle btn-ghost size-10"><RefreshCw className="size-4" /></button>
          <button type="button" onClick={exporter} disabled={!liste.length} aria-label="Exporter en CSV" className="btn btn-circle btn-ghost size-10"><Download className="size-4" /></button>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[19rem_1fr]">
          <div className="space-y-4">
            <dl className="grid grid-cols-3 divide-x divide-base-200 rounded-2xl border border-base-300 text-center">
              <div className="p-3"><dt className="text-xs text-base-content/60">En cours</dt><dd className="text-xl font-semibold">{nombre("cours")}</dd></div>
              <div className="p-3"><dt className="text-xs text-base-content/60">À venir</dt><dd className="text-xl font-semibold">{nombre("venir")}</dd></div>
              <div className="p-3"><dt className="text-xs text-base-content/60">Ce mois</dt><dd className="text-sm font-semibold leading-7">{fcfa(ceMois.reduce((n, e) => n + (e.montant ?? 0), 0))}</dd></div>
            </dl>

            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-base-200 p-1">
              {([["reservations", "Réservations", CalendarClock], ["tickets", "Tickets", Ticket]] as const).map(([cle, nom, Icone]) => (
                <button key={cle} type="button" role="tab" aria-selected={onglet === cle} onClick={() => { setOnglet(cle); setDetail(null); changer({ plaque: "" }); }}
                  className={`flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium lg:h-8 ${onglet === cle ? "bg-base-100" : "text-base-content/60"}`}>
                  <Icone className="size-4" />
                  {/* La marge à droite réserve la place de la pastille, qui ne cache rien */}
                  <span className={`relative ${cle === "tickets" ? "pr-4" : ""}`}>
                    {nom}
                    {cle === "tickets" && <BadgeTickets />}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <label className="input h-11 min-w-0 flex-1 border-0 bg-base-200 lg:h-9">
                <Search className="size-4 opacity-50" aria-hidden="true" />
                <input type="search" value={texte} onChange={(e) => setTexte(e.target.value)} aria-label="Rechercher par lieu, plaque ou référence"
                  placeholder="Lieu, plaque, référence" className="text-base lg:text-sm" />
              </label>
              <button type="button" aria-expanded={ouvert} aria-controls="filtres" onClick={() => setOuvert(!ouvert)} className="btn h-11 border-0 bg-base-200 px-3 lg:h-9">
                <SlidersHorizontal className="size-4" /><span className="sr-only">Filtres</span>
                {actifs > 0 && <span className="badge badge-neutral badge-sm">{actifs}</span>}
              </button>
            </div>

            <div id="filtres" className={`${ouvert ? "" : "hidden lg:block"} space-y-4 rounded-2xl border border-base-300 p-4`}>
              <fieldset>
                <legend className="mb-2 text-xs font-medium text-base-content/60">État</legend>
                <div className="flex flex-wrap gap-2">
                  {[["actuels", "Actuels"], ["tous", "Tous"], ["fini", "Terminés"], ["annule", "Annulés"]].map(([v, nom]) => (
                    <button key={v} type="button" aria-pressed={filtres.statut === v} onClick={() => changer({ statut: v })} className={puce(filtres.statut === v)}>{nom}</button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-xs font-medium text-base-content/60">Type</legend>
                <div className="flex flex-wrap gap-2">
                  {[["", "Tous"], ["VOIRIE", "Voirie"], ["HORS_VOIRIE", "Parking"]].map(([v, nom]) => (
                    <button key={nom} type="button" aria-pressed={filtres.type === v} onClick={() => changer({ type: v })} className={puce(filtres.type === v)}>{nom}</button>
                  ))}
                </div>
              </fieldset>
              <label className="block">
                <span className="mb-2 block text-xs font-medium text-base-content/60">Véhicule</span>
                <select value={filtres.plaque} onChange={(e) => changer({ plaque: e.target.value })} className={`select ${champ}`}>
                  <option value="">Tous mes véhicules</option>
                  {plaques.map((p) => <option key={p}>{p}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {([["du", "Du"], ["au", "Au"]] as const).map(([cle, nom]) => (
                  <label key={cle} className="block min-w-0">
                    <span className="mb-2 block text-xs font-medium text-base-content/60">{nom}</span>
                    <input type="date" value={filtres[cle]} onChange={(e) => changer({ [cle]: e.target.value })} className={`input ${champ}`} />
                  </label>
                ))}
              </div>
              <label className="block">
                <span className="mb-2 block text-xs font-medium text-base-content/60">Trier par</span>
                <select value={filtres.tri} onChange={(e) => changer({ tri: e.target.value })} className={`select ${champ}`}>
                  <option value="date">Date</option><option value="montant">Montant</option>
                </select>
              </label>
              <button type="button" onClick={reinitialiser} className={`${bouton} btn-block`}><RotateCcw className="size-4" />Réinitialiser</button>
            </div>

          </div>

          <section aria-label="Résultats" className="min-w-0">
            <p aria-live="polite" className="mb-3 text-xs text-base-content/60">
              {message || (donnees ? `${liste.length} résultat${liste.length > 1 ? "s" : ""}` : "")}
            </p>

            {erreur && (
              <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-base-300 p-4">
                <p className="text-sm">{erreur}{donnees ? " Les informations affichées peuvent dater." : ""}</p>
                <button type="button" onClick={charger} className={bouton}>Réessayer</button>
              </div>
            )}

            {donnees && !liste.length && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-base-300 px-4 py-10 text-center">
                <TicketX className="size-8 text-base-content/30" />
                <p className="text-sm text-base-content/60">{toutes.length ? "Aucun résultat avec ces critères." : onglet === "tickets" ? "Aucun ticket pour le moment." : "Aucune réservation pour le moment."}</p>
                {!!toutes.length && <button type="button" onClick={reinitialiser} className={bouton}>Voir les actuels</button>}
              </div>
            )}

            <ul className="space-y-3">
              {liste.map((e) => {
                const s = etatDe(e, maintenant);
                const debut = new Date(e.debut).getTime();
                const fin = new Date(e.fin).getTime();
                const actuel = s === "cours" || s === "venir";
                const delaiArrivee = actuel && e.arriver_avant && new Date(e.arriver_avant).getTime() > maintenant;
                const bientot = s === "cours" && fin - maintenant <= 15 * 60000;
                const deplie = detail === e.id;
                return (
                  <li key={`${onglet}-${e.id}`} className="rounded-2xl border border-base-300">
                    <button type="button" aria-expanded={deplie} onClick={() => { setDetail(deplie ? null : e.id); setAAnnuler(null); }} className="w-full cursor-pointer p-4 text-left">
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{e.zone}</span>
                          <span className="block truncate text-xs text-base-content/60">{nomType(e.type_zone)} · {e.quartier}{e.place ? ` · place n° ${e.place}` : ""}</span>
                        </span>
                        <span className={`badge badge-sm badge-soft shrink-0 font-medium ${bientot ? "badge-warning" : s === "cours" ? "badge-success" : s === "venir" ? "badge-info" : "badge-ghost"}`}>{NOMS_ETAT[s]}</span>
                      </span>

                      {actuel && (
                        <span className="mt-3 block text-xl font-semibold tabular-nums">
                          {s === "cours" ? `Il reste ${chrono(fin - maintenant)}` : `Commence dans ${chrono(debut - maintenant)}`}
                        </span>
                      )}
                      {s === "cours" && (
                        <progress aria-label="Temps écoulé" value={maintenant - debut} max={fin - debut} className={`progress mt-2 h-1.5 w-full ${bientot ? "progress-warning" : "progress-neutral"}`} />
                      )}
                      {bientot && <span className="mt-2 block text-xs font-medium text-warning">Bientôt terminé : pensez à reprendre votre véhicule.</span>}
                      {delaiArrivee && <span className="mt-2 block text-xs font-medium text-warning">Arrivez avant {quand(e.arriver_avant!)}, sinon la place est libérée.</span>}

                      <span className="mt-3 grid grid-cols-2 gap-3">
                        <span><span className="block text-xs text-base-content/60">Début</span><span className="block text-sm font-medium">{quand(e.debut)}</span></span>
                        <span><span className="block text-xs text-base-content/60">Fin</span><span className="block text-sm font-medium">{quand(e.fin)}</span></span>
                      </span>
                      <span className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-base-300 pt-3 text-sm font-semibold">
                        <span className="flex items-center gap-2"><Car className="size-4 text-base-content/55" />{e.plaque}</span>
                        <span className="flex items-center gap-2">{fcfa(e.montant)}<ChevronDown className={`size-4 text-base-content/40 ${deplie ? "rotate-180" : ""}`} /></span>
                      </span>
                    </button>

                    {deplie && (
                      <div className="space-y-3 border-t border-base-200 p-4">
                        <dl className="space-y-2 text-sm">
                          <div className="flex justify-between gap-3"><dt className="text-base-content/60">Durée</dt><dd className="font-medium">{duree(fin - debut)}</dd></div>
                          {e.paye !== undefined && <div className="flex justify-between gap-3"><dt className="text-base-content/60">Paiement</dt><dd className="font-medium">{e.paye ? "Payé" : "À payer"}</dd></div>}
                          {e.numero && (
                            <div className="flex items-center justify-between gap-3">
                              <dt className="text-base-content/60">Référence</dt>
                              <dd><button type="button" onClick={() => copier(e.numero!, "Référence copiée.")} className="flex min-h-8 cursor-pointer items-center gap-2 font-medium">{e.numero}<Copy className="size-3.5 text-base-content/55" /></button></dd>
                            </div>
                          )}
                        </dl>
                        <div className="flex flex-wrap gap-2">
                          {actuel && <button type="button" onClick={() => setControle(e)} className="btn btn-neutral h-10 text-sm lg:h-8"><ShieldCheck className="size-4" />Montrer à l’agent</button>}
                          {actuel && e.lat != null && e.lon != null && (
                            <a href={`https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lon}`} target="_blank" rel="noreferrer" className={bouton}><Navigation className="size-4" />Itinéraire</a>
                          )}
                          <button type="button" onClick={() => partager(e)} className={bouton}><Share2 className="size-4" />Partager</button>
                          {!actuel && e.zone_id && <Link href={`/stationnement?zone=${e.zone_id}`} className={bouton}><RotateCcw className="size-4" />Réserver à nouveau</Link>}
                          {annulable(e, maintenant) && aAnnuler !== e.id && (
                            <button type="button" onClick={() => setAAnnuler(e.id)} className={`${bouton} text-error`}><X className="size-4" />Annuler</button>
                          )}
                        </div>
                        {aAnnuler === e.id && annulable(e, maintenant) && (
                          <div className="rounded-xl bg-base-200 p-3">
                            <p className="text-sm">Annuler cette réservation ? La place sera libérée.</p>
                            <div className="mt-2 flex gap-2">
                              <button type="button" onClick={() => setAAnnuler(null)} className="btn h-10 flex-1 border-0 bg-base-100 text-sm lg:h-8">Garder</button>
                              <button type="button" onClick={() => annuler(e.id)} className="btn btn-error h-10 flex-1 text-sm lg:h-8"><Check className="size-4" />Oui, annuler</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Link href="/stationnement" className="btn btn-primary btn-block mt-4 h-11 text-sm lg:hidden">Réserver une place</Link>
          </section>
        </div>
      </div>

      {controle && (
        <dialog ref={fenetre} onClose={() => setControle(null)} aria-label="Preuve à montrer à l’agent" className="modal modal-bottom sm:modal-middle">
          <div className="modal-box w-full max-w-none p-6 text-center sm:max-w-sm">
            <p className="text-xs font-medium text-base-content/60">{NOMS_ETAT[etatDe(controle, maintenant)]} · {nomType(controle.type_zone)}</p>
            <p className="mt-3 rounded-xl border-4 border-neutral py-4 text-3xl font-bold tracking-widest">{controle.plaque}</p>
            <p className="mt-4 text-sm font-semibold">{controle.zone}{controle.place ? ` · place n° ${controle.place}` : ""}</p>
            <p className="mt-1 text-sm">Jusqu’au {quand(controle.fin)}</p>
            {etatDe(controle, maintenant) === "cours" && (
              <p className="mt-2 text-xl font-semibold tabular-nums">Il reste {chrono(new Date(controle.fin).getTime() - maintenant)}</p>
            )}
            {controle.numero && <p className="mt-3 text-xs text-base-content/60">Référence {controle.numero}</p>}
            <form method="dialog"><button className={`${bouton} btn-block mt-5`}>Fermer</button></form>
          </div>
        </dialog>
      )}
    </main>
  );
}