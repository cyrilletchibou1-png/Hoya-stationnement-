"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Accessibility, ArrowLeft, Camera, Check, ChevronLeft, ChevronRight, CircleCheck, Info, Minus, Navigation, Plus, Share2, SquareParking } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import CarteItineraire from "@/components/CarteItineraire";
import { get } from "@/lib/api";
import { calculerItineraire, type Itineraire } from "@/lib/Itineraire";
import { lirePlaque } from "@/lib/plaque";
import { reserverPlace } from "@/lib/Reservation";

gsap.registerPlugin(useGSAP, ScrollTrigger);
// Cohérence : une seule courbe, peu de durées, et seulement position, taille et opacité (peu coûteux)
const RYTHME = { duration: 0.7, ease: "power3.out", clearProps: "transform,opacity" };
const DECALAGE = 0.18; // secondes entre deux blocs
// Téléphone : au défilement. Ordinateur : à la suite. Rien si l’appareil demande moins de mouvement.
const ECRANS = {
  mobile: "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
  bureau: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
};
const SEUIL = 0.92; // un bloc s’anime quand son haut passe ce niveau de l’écran

// Fait entrer des éléments. Sur téléphone, chacun attend d’être visible.
function entrer(elements: HTMLElement[], depuis: (e: HTMLElement, i: number) => gsap.TweenVars,
  mobile: boolean, debut = 0, pas = DECALAGE, declencheur?: HTMLElement) {
  let immediats = 0;
  const seuil = window.innerHeight * SEUIL;
  const resteADefiler = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
  elements.forEach((element, i) => {
    const repere = declencheur ?? element;
    const haut = repere.getBoundingClientRect().top;
    // Déjà visible, ou impossible à atteindre en défilant : on l’anime tout de suite
    const attendre = mobile && haut >= seuil && haut - resteADefiler < seuil - 8;
    gsap.from(element, {
      ...RYTHME, opacity: 0, ...depuis(element, i),
      delay: !mobile ? debut + i * pas : !attendre ? immediats++ * pas : declencheur ? i * pas : 0,
      scrollTrigger: attendre ? { trigger: repere, start: `top ${SEUIL * 100}%`, once: true } : undefined,
    });
  });
}

type Point = { lat: number; lon: number };
type Place = { id: number; numero: number; pmr: boolean; etat: "LIBRE" | "OCCUPEE" | "DEPASSEE" | "RESERVEE" };
type Zone = {
  geometry: { coordinates: [number, number] };
  properties: { id: number; nom: string; type: string; quartier: string; capacite: number; libres?: number | null };
};

const deux = (n: number) => String(n).padStart(2, "0");
const champJour = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
const champHeure = (d: Date) => `${deux(d.getHours())}:${deux(d.getMinutes())}`;
const complete = (d: Date) => `${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} à ${champHeure(d)}`;
const nomType = (t: string) => (t === "VOIRIE" ? "Sur voirie" : t === "HORS_VOIRIE" ? "Parking" : "Autre");
const ETAPES = ["zones", "place", "plaque", "recap"] as const;
const NOMS = ["Zone", "Réservation", "Plaque", "Confirmer"];
const quand = (d: Date) => d.toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const libelle = "mb-2 text-xs font-medium text-base-content/60"; // étiquette de groupe
const titre = "text-xl font-semibold tracking-tight lg:text-2xl";
const secondaire = "btn h-11 border-0 bg-base-200 text-sm font-medium hover:bg-base-300 lg:h-9"; // bouton neutre
// Choix : 44 px de haut, neutre. La couleur de marque est réservée à l’action principale.
const pastille = (actif: boolean) => `h-10 min-w-10 cursor-pointer rounded-full px-3.5 text-sm font-medium lg:h-8 lg:min-w-8 lg:px-3 ${actif ? "bg-neutral text-neutral-content" : "bg-base-200 hover:bg-base-300"}`;
const heure = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const position = (z: Zone): Point => ({ lat: z.geometry.coordinates[1], lon: z.geometry.coordinates[0] });
const lisible = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace(".", ",")} km`);

// Distance à vol d’oiseau en km (formule de haversine)
function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export default function Page() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [tarifs, setTarifs] = useState<Record<string, number>>({});
  const [zoneId, setZoneId] = useState<number | null>(null);
  const [quartier, setQuartier] = useState("");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [choisie, setChoisie] = useState<number | null>(null);
  const [etape, setEtape] = useState<(typeof ETAPES)[number]>("zones");
  const [plaque, setPlaque] = useState("");
  const [lecture, setLecture] = useState(false);
  const [avis, setAvis] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [recu, setRecu] = useState<{ numero: number; expire: string } | null>(null);
  const [erreur, setErreur] = useState("");
  const [ici, setIci] = useState<Point | null>(null);
  const [origine, setOrigine] = useState<Point | null>(null);
  const [route, setRoute] = useState<Itineraire | null>(null);
  const [nombre, setNombre] = useState(5); // zones affichées dans la liste
  const [refusee, setRefusee] = useState(false);
  const [version, setVersion] = useState(0);
  const [heures, setHeures] = useState(2);
  const [mensuel, setMensuel] = useState(false);
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  const [prevu, setPrevu] = useState<{ jour: string; heure: string } | null>(null); // null = tout de suite
  const [type, setType] = useState("");

  // L’heure actuelle, lue dans le navigateur et tenue à jour
  useEffect(() => {
    setMaintenant(new Date());
    const horloge = setInterval(() => setMaintenant(new Date()), 15000);
    return () => clearInterval(horloge);
  }, []);
  const [actualise, setActualise] = useState<Date | null>(null);
  const [partage, setPartage] = useState("");

  // La dernière plaque utilisée est reproposée sur cet appareil
  useEffect(() => {
    try { setPlaque(localStorage.getItem("plaque") ?? ""); } catch {}
  }, []);

  // Zone choisie à l’accueil (?zone=12) : on l’ouvre et on reste dans son quartier. Sinon, on propose.
  useEffect(() => {
    get<{ features: Zone[]; tarifs?: Record<string, number> }>("zones/")
      .then((d) => {
        const demandee = Number(new URLSearchParams(window.location.search).get("zone"));
        const depart = d.features.find((z) => z.properties.id === demandee);
        setZones(d.features);
        setTarifs(d.tarifs ?? {});
        if (!depart) return;
        setQuartier(depart.properties.quartier);
        setZoneId(depart.properties.id);
        setEtape("place");
      })
      .catch((e) => setErreur(e.message));
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) { setRefusee(true); return; }
    const suivi = navigator.geolocation.watchPosition(({ coords }) => {
      const p = { lat: coords.latitude, lon: coords.longitude };
      setIci(p);
      // Le trajet n’est recalculé qu’après 100 m
      setOrigine((o) => (o && distance(o, p) < 0.1 ? o : p));
    }, () => setRefusee(true), { enableHighAccuracy: true });
    return () => navigator.geolocation.clearWatch(suivi);
  }, []);

  useEffect(() => {
    if (zoneId === null) return;
    let annule = false;
    const charger = () =>
      get<{ places: Place[] }>(`zones/${zoneId}/places/`)
        .then((d) => { if (!annule) { setPlaces(d.places); setActualise(new Date()); } })
        .catch((e) => { if (!annule) setErreur(e.message); });
    charger();
    const minuterie = setInterval(charger, 20000);
    return () => { annule = true; clearInterval(minuterie); };
  }, [zoneId, version]);

  const zone = zones.find((z) => z.properties.id === zoneId);

  useEffect(() => {
    setRoute(null);
    if (!zone || !origine || distance(origine, position(zone)) <= 0.05) return;
    const arret = new AbortController();
    calculerItineraire(origine, position(zone), arret.signal).then(setRoute).catch(() => {});
    return () => arret.abort();
  }, [zoneId, origine, zones]); // eslint-disable-line react-hooks/exhaustive-deps

  // De la plus proche à la plus éloignée ; l’ordre suit vos déplacements
  const voisines = zones
    .filter((z) => (!quartier || z.properties.quartier === quartier) && (etape !== "zones" || !type || z.properties.type === type))
    .sort((a, b) => (origine ? distance(origine, position(a)) - distance(origine, position(b)) : 0));
  const complet = (z: Zone) => z.properties.libres != null && z.properties.libres <= 0;
  const conseillee = voisines.find((z) => !complet(z));
  const repere = zone ?? conseillee ?? voisines[0];
  const libres = places?.filter((p) => p.etat === "LIBRE") ?? [];
  // La place choisie, sinon la première libre non réservée aux handicapés
  const place = libres.find((p) => p.id === choisie) ?? libres.find((p) => !p.pmr);
  const km = ici && zone ? distance(ici, position(zone)) : null;
  const vue = zone ?? conseillee;
  const kmVue = ici && vue ? distance(ici, position(vue)) : null;
  function voisine(pas: number) {
    if (!voisines.length || recu) return;
    const i = voisines.findIndex((z) => z.properties.id === zoneId);
    choisirZone(voisines[(i + pas + voisines.length) % voisines.length].properties.id);
  }

  const jour = prevu?.jour ?? (maintenant ? champJour(maintenant) : "");
  const debut = prevu?.heure ?? (maintenant ? champHeure(maintenant) : "");
  const depart = prevu ? new Date(`${prevu.jour}T${prevu.heure}`) : (maintenant ?? new Date());
  // 5 minutes de marge, le temps de remplir le formulaire
  const creneauValide = !!jour && !!debut && (!prevu || depart.getTime() > Date.now() - 300000);
  // Le forfait journée s’applique seul quand il revient moins cher que les heures
  const journee = !mensuel && !!tarifs.HEURE && !!tarifs.JOUR && heures * tarifs.HEURE > tarifs.JOUR;
  const forfait = mensuel ? "MOIS" : journee ? "JOUR" : "HEURE";
  const quantite = forfait === "HEURE" ? heures : 1;
  const total = tarifs[forfait] ? tarifs[forfait] * quantite : null;
  const fin = new Date(depart);
  if (mensuel) fin.setMonth(fin.getMonth() + 1);
  else fin.setTime(depart.getTime() + heures * 3600000);
  const dureeTexte = mensuel ? "1 mois" : `${heures} h`;
  const rang = ETAPES.indexOf(etape);
  const changerDebut = (j: string, h: string) => setPrevu({ jour: j, heure: h });

  // Animations GSAP, désactivées si l’appareil demande moins de mouvement
  const racine = useRef<HTMLDivElement>(null);
  const ecran = recu ? "recu" : etape;
  const pret = zones.length > 0;
  const tous = (cibles: string) => gsap.utils.toArray<HTMLElement>(cibles, racine.current);
  const animer = (jouer: (mobile: boolean) => void) => {
    gsap.matchMedia().add(ECRANS, (c) => jouer(!!c.conditions?.mobile));
  };

  // Sur téléphone, un nouvel écran commence en haut du panneau
  useLayoutEffect(() => {
    const panneau = racine.current?.parentElement;
    if (panneau && window.innerWidth < 1024 && panneau.getBoundingClientRect().top < 0) panneau.scrollIntoView();
  }, [ecran]);

  // Nouvel écran. On anime l’opacité sans masquer : on peut cliquer sans attendre.
  useGSAP(() => animer((mobile) => {
    const jalon = tous("[data-jalon]");
    if (jalon.length) gsap.from(jalon, { ...RYTHME, scaleX: 0, transformOrigin: "left", ease: "power2.inOut" });
    // La liste des zones est animée ligne par ligne, plus bas
    const blocs = tous("[data-ecran] > :not([data-barre])").filter((b) => !b.querySelector("[data-zone]") && b.textContent);
    // Le titre glisse de côté, les encadrés grandissent, les champs montent
    entrer(blocs, (b, i) => (i === 0 ? { x: -24 } : b.matches(".rounded-2xl, .rounded-3xl, dl, label") ? { scale: 0.95 } : { y: 20 }), mobile, 0.1);
    const succes = tous("[data-succes]");
    if (succes.length) gsap.from(succes, { ...RYTHME, scale: 0.4, rotation: -30, opacity: 0, duration: 0.9, ease: "back.out(1.8)", delay: 0.2 });
  }), { scope: racine, dependencies: [ecran, pret], revertOnUpdate: true });

  // Zones : elles entrent une à une par la droite
  useGSAP(() => animer((mobile) => {
    entrer(tous("[data-zone]"), () => ({ x: 32 }), mobile, 0.3, 0.12);
  }), { scope: racine, dependencies: [ecran, pret, type, nombre], revertOnUpdate: true });

  // Numéros de place : ils apparaissent comme des bulles quand leur rangée est visible
  useGSAP(() => animer((mobile) => {
    const puces = tous("[data-puce]").slice(0, 10);
    if (puces.length) entrer(puces, () => ({ scale: 0.5, duration: 0.5, ease: "back.out(1.6)" }), mobile, 0.7, 0.06, puces[0].parentElement ?? undefined);
  }), { scope: racine, dependencies: [ecran, !!places], revertOnUpdate: true });

  // La hauteur de la page change quand les données arrivent : on recalcule les repères
  useEffect(() => { ScrollTrigger.refresh(); }, [ecran, pret, !!places, !!route, type, nombre]);

  // La date de fin et le montant réagissent au choix de la durée
  useGSAP(() => animer(() => {
    const calculs = tous("[data-calcul]");
    if (calculs.length) gsap.from(calculs, { ...RYTHME, y: 10, opacity: 0.2, duration: 0.5 });
  }), { scope: racine, dependencies: [total, dureeTexte], revertOnUpdate: true });

  async function partager() {
    if (!zone) return;
    const { lat, lon } = position(zone);
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
    try {
      if (navigator.share) await navigator.share({ title: zone.properties.nom, url });
      else { await navigator.clipboard.writeText(url); setPartage("Lien copié"); }
    } catch {}
  }

  function changerZone(id: number) {
    setZoneId(id);
    setPlaces(null);
    setChoisie(null);
    setErreur("");
  }

  function choisirZone(id: number) {
    changerZone(id);
    setEtape("place");
  }

  function retour() {
    setErreur("");
    if (etape === "place") { setEtape("zones"); setZoneId(null); setPlaces(null); }
    else setEtape(etape === "recap" ? "plaque" : "place");
  }
  function auxZones() {
    setRecu(null); setEtape("zones"); setZoneId(null); setPlaces(null); setChoisie(null);
  }
  // Une simple flèche, en haut : vers l’étape d’avant, ou l’accueil depuis la liste
  const fleche = (classe: string) => {
    const style = `btn btn-ghost btn-circle size-10 text-base-content ${classe}`;
    return !recu && etape === "zones"
      ? <a href="/" aria-label="Retour à l’accueil" className={style}><ArrowLeft className="size-5" /></a>
      : <button type="button" onClick={recu ? auxZones : retour} aria-label="Retour" className={style}><ArrowLeft className="size-5" /></button>;
  };
  // Barre d’actions, toujours visible en bas
  const barre = "sticky bottom-0 -mx-4 flex gap-2 border-t border-base-200 bg-base-100 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:-mx-8 lg:px-8";

  async function scanner(e: React.ChangeEvent<HTMLInputElement>) {
    const photo = e.target.files?.[0];
    e.target.value = "";
    if (!photo) return;
    setLecture(true);
    setAvis("");
    try {
      const lue = await lirePlaque(photo);
      if (lue) setPlaque(lue);
      setAvis(lue ? "Vérifiez la plaque avant de valider." : "Plaque illisible. Rapprochez-vous ou saisissez-la.");
    } catch {
      setAvis("La lecture a échoué. Saisissez la plaque.");
    } finally {
      setLecture(false);
    }
  }

  async function reserver(e: React.FormEvent) {
    e.preventDefault();
    if (!place || zoneId === null) return;
    if (!creneauValide) { setErreur("L’heure de début est passée. Choisissez-en une autre."); return; }
    setEnvoi(true);
    setErreur("");
    try {
      const r = await reserverPlace(zoneId, place.id, plaque.trim().toUpperCase(), forfait, quantite, (prevu ? depart : new Date()).toISOString());
      try { localStorage.setItem("plaque", plaque.trim().toUpperCase()); } catch {}
      setRecu({ numero: place.numero, expire: r.expire_le });
      setVersion((v) => v + 1);
    } catch (x) {
      setErreur(x instanceof Error ? x.message : "La réservation a échoué.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <main style={{ "--depth": 0 } as React.CSSProperties} className="relative flex min-h-dvh flex-col bg-base-100 [&_*]:shadow-none lg:grid lg:h-dvh lg:grid-cols-2">
      {fleche("absolute top-2 left-2 z-30 bg-base-100 lg:hidden")}
      {/* Carte : à droite sur ordinateur, en haut sur téléphone */}
      <div data-lenis-prevent className="relative h-64 shrink-0 bg-base-200 lg:order-2 lg:h-auto">
        <div className="absolute inset-0 isolate z-0">
          {repere && (
          <CarteItineraire centre={zone ? position(zone) : origine ?? position(repere)} ici={ici} choisi={zone?.properties.id ?? null} vedette={repere.properties.id} favoris={[]}
            onChoisir={(id) => { if (!recu) choisirZone(id); }}
            trace={zone ? route?.points ?? null : null} margeGauche={0} margeDroite={0}
            parkings={voisines.map((z) => ({ ...position(z), id: z.properties.id, nom: z.properties.nom, capacite: z.properties.capacite, libres: z.properties.id === zoneId && places ? libres.length : z.properties.libres }))} />
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 p-3 pl-14 text-xs lg:p-6">
          <span className="truncate rounded-full bg-base-100 px-3 py-1.5 font-bold">{quartier || vue?.properties.quartier || "Autour de vous"}</span>
          <span className="flex shrink-0 gap-3 rounded-full bg-base-100 px-3 py-1.5">
            <span><b>{voisines.length}</b> zone{voisines.length > 1 ? "s" : ""}</span>
            {zone && places && <span><b>{libres.length}</b> libre{libres.length > 1 ? "s" : ""}</span>}
          </span>
        </div>
        {kmVue !== null && (
          <p className="pointer-events-none absolute top-16 left-3 z-10 flex items-center gap-2 rounded-2xl bg-base-100/90 px-3 py-1.5 lg:top-24 lg:left-10">
            <span className="text-xl font-semibold lg:text-2xl">{lisible(kmVue).split(" ")[0]}</span>
            <span className="text-xs leading-tight"><b>{lisible(kmVue).split(" ")[1]}</b><br />
              <span className="text-base-content/55">{kmVue <= 0.05 ? "vous y êtes" : zone && route ? `${route.minutes} min en voiture` : "à vol d’oiseau"}</span></span>
          </p>
        )}
        {zone && !recu && voisines.length > 1 && (
          <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1 lg:bottom-8 lg:left-8">
            <button type="button" onClick={() => voisine(-1)} aria-label="Zone précédente" className="btn btn-sm btn-square border-base-300 bg-base-100"><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => voisine(1)} className="btn btn-sm border-0 bg-base-100 text-xs tracking-[0.15em] uppercase">Zone suivante<ChevronRight className="size-4" /></button>
          </div>
        )}
      </div>

      <section className="relative isolate flex-1 overflow-x-clip lg:order-1 lg:overflow-y-auto">
        {/* Cercles décoratifs, comme sur la maquette */}
        <span aria-hidden="true" className="pointer-events-none absolute top-8 right-8 -z-10 size-24 rounded-full border-8 border-base-200" />
        <div ref={racine} className="mx-auto flex min-h-full max-w-md flex-col px-4 pt-6 lg:px-8 lg:pt-8">
        <div className="mb-4 flex h-10 items-center gap-2">
          {fleche("-ml-2 hidden lg:inline-flex")}
          <p className="flex items-center gap-2 text-sm font-semibold"><SquareParking className="size-5 text-primary" />Hoya</p>
        </div>
        {!recu && (
          <ol className="mb-8 grid grid-cols-4 gap-2" aria-label="Étapes de la réservation">
            {NOMS.map((nom, i) => (
              <li key={nom} aria-current={i === rang ? "step" : undefined}>
                <button type="button" disabled={i >= rang} onClick={() => { setEtape(ETAPES[i]); if (i === 0) { setZoneId(null); setPlaces(null); setErreur(""); } }} className="min-h-11 w-full text-left enabled:cursor-pointer">
                  <span data-jalon={i === rang ? "" : undefined} className={`block h-1.5 rounded-full ${i <= rang ? "bg-neutral" : "bg-base-300"}`} />
                  <span className={`mt-1 flex items-center gap-1 text-xs ${i === rang ? "font-bold" : "text-base-content/60"}`}>
                    {i < rang && <Check className="size-3" />}{nom}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {erreur && <p role="alert" className="alert alert-error mb-4 rounded-2xl text-sm">{erreur}</p>}
        {!zones.length && !erreur && <div className="skeleton h-40 w-full rounded-3xl" />}

        {etape === "zones" && zones.length > 0 && (
          <div data-ecran className="flex flex-1 flex-col gap-6">
            <div>
              <h1 className={titre}>Trouvez votre place</h1>
              <p className="mt-2 text-sm text-base-content/60">
                {origine ? "De la plus proche à la plus éloignée" : refusee ? "Autorisez la localisation pour voir les plus proches." : "Recherche de votre position…"}
              </p>
            </div>
            <div>
              <p className={libelle}>Type</p>
              <div className="flex gap-2">
                {[["", "Tous"], ["VOIRIE", "Voirie"], ["HORS_VOIRIE", "Parking"]].map(([v, nom]) => (
                  <button key={nom} type="button" aria-pressed={type === v} onClick={() => setType(v)} className={pastille(type === v)}>{nom}</button>
                ))}
              </div>
            </div>
            <ul className="space-y-2">
              {voisines.slice(0, nombre).map((z) => {
                const top = !!origine && z === conseillee;
                return (
                  <li key={z.properties.id} data-zone>
                    <button type="button" onClick={() => choisirZone(z.properties.id)}
                      className={`flex w-full cursor-pointer items-center gap-4 rounded-xl border p-3 text-left ${top ? "border-neutral" : "border-base-200 hover:bg-base-200"}`}>
                      <span className="w-14 shrink-0 text-center text-xs font-semibold">{ici ? lisible(distance(ici, position(z))) : "—"}</span>
                      <span className="min-w-0 flex-1">
                        {top && <span className="text-xs font-bold">La plus proche avec de la place</span>}
                        <span className="block truncate text-sm font-semibold">{z.properties.nom}</span>
                        <span className={`block truncate text-xs ${complet(z) ? "font-bold text-error" : "text-base-content/55"}`}>
                          {nomType(z.properties.type)} · {z.properties.quartier} · {complet(z) ? "Complet" : z.properties.libres != null ? `${z.properties.libres} libres` : `${z.properties.capacite} places`}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 opacity-40" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {voisines.length > nombre && <button type="button" onClick={() => setNombre(nombre + 5)} className={`${secondaire} btn-block`}>Voir plus loin</button>}
<div className="h-2" />
          </div>
        )}

        {zone && recu && (
          <div data-ecran className="flex flex-1 flex-col gap-6">
            <div className="text-center">
              <CircleCheck data-succes className="mx-auto size-14 text-success" />
              <h1 className="mt-3 text-xl font-semibold">Place n° {recu.numero} réservée</h1>
              <p className="text-base-content/60">{zone.properties.nom}</p>
            </div>
            <p className="rounded-2xl bg-base-200 p-4 text-center">Réservée jusqu’au <b>{quand(new Date(recu.expire))}</b></p>
            <dl className="divide-y divide-base-200 rounded-2xl border border-base-300 px-4 text-sm">
              {[["Type", nomType(zone.properties.type)], ["Plaque", plaque.toUpperCase()], ["Début", quand(depart)], ["Durée", dureeTexte], ["Montant estimé", total === null ? "—" : fcfa(total)], ["Distance", km === null ? "—" : lisible(km)]].map(([t, v]) => (
                <div key={t} className="flex justify-between py-2.5"><dt className="text-base-content/55">{t}</dt><dd className="font-bold">{v}</dd></div>
              ))}
            </dl>
            <div className="grid grid-cols-2 gap-2">
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${position(zone).lat},${position(zone).lon}`} target="_blank" rel="noreferrer" className="btn btn-primary h-11 text-sm lg:h-9"><Navigation className="size-4" />Y aller</a>
              <button type="button" onClick={partager} className={secondaire}><Share2 className="size-4" />{partage || "Partager"}</button>
            </div>
<div className="h-2" />
          </div>
        )}

        {zone && !recu && etape === "place" && (
          <div data-ecran className="flex flex-1 flex-col gap-6">
            <div>
              <h1 className={titre}>Réservez votre place</h1>
            </div>

            <div className="rounded-2xl border border-base-300 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{zone.properties.nom}</p>
                  <p className="text-xs text-base-content/60">{zone.properties.quartier}</p>
                </div>
                <span className="badge badge-neutral shrink-0">{nomType(zone.properties.type)}</span>
              </div>
              <p className="mt-2 text-xs text-base-content/60">
                {zone.properties.type === "VOIRIE" ? "Stationnement au bord de la rue." : zone.properties.type === "HORS_VOIRIE" ? "Stationnement hors de la rue, dans un parking." : "Autre type d’emplacement."}
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-4">
                {([
                  ["Distance", km === null ? "—" : lisible(km)],
                  ["Trajet", km !== null && km <= 0.05 ? "Sur place" : route ? `${route.minutes} min` : "—"],
                  ["Libres", places ? `${libres.length} / ${zone.properties.capacite}` : "…"],
                  ["Par heure", tarifs.HEURE ? fcfa(tarifs.HEURE) : "—"],
                  ["Par jour", tarifs.JOUR ? fcfa(tarifs.JOUR) : "—"],
                  ["Par mois", tarifs.MOIS ? fcfa(tarifs.MOIS) : "—"],
                ]).map(([t, v]) => (
                  <div key={t}><dt className="text-xs text-base-content/60">{t}</dt><dd className="text-sm font-semibold">{v}</dd></div>
                ))}
              </dl>
              {!!places?.some((p) => p.pmr) && (
                <p className="mt-4 flex items-center gap-2 text-xs text-base-content/60"><Accessibility className="size-4" />{places.filter((p) => p.pmr).length} place(s) réservée(s) aux personnes handicapées</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <p className={libelle}>Début</p>
                {prevu ? <button type="button" onClick={() => setPrevu(null)} className="link mb-2 text-xs">Revenir à maintenant</button>
                  : <span className="mb-2 text-xs font-medium">Maintenant</span>}
              </div>
              <div className="grid grid-cols-[1.3fr_1fr] gap-2">
                <input type="date" aria-label="Jour de début" value={jour} min={maintenant ? champJour(maintenant) : undefined} onChange={(e) => changerDebut(e.target.value, debut)} className="input h-11 w-full border-0 bg-base-200 text-base font-medium lg:h-9 lg:text-sm" />
                <input type="time" aria-label="Heure de début" value={debut} onChange={(e) => changerDebut(jour, e.target.value)} className="input h-11 w-full border-0 bg-base-200 text-base font-medium lg:h-9 lg:text-sm" />
              </div>
              {jour && !creneauValide && <p role="alert" className="mt-1 text-xs text-error">Cette heure est déjà passée.</p>}
            </div>

            <div>
              <p className={libelle}>Durée</p>
              <div className="flex flex-wrap items-center gap-2">
                {[1, 2, 4, 8].map((h) => (
                  <button key={h} type="button" aria-pressed={!mensuel && heures === h} onClick={() => { setHeures(h); setMensuel(false); }} className={pastille(!mensuel && heures === h)}>{h} h</button>
                ))}
                <button type="button" aria-pressed={mensuel} onClick={() => setMensuel(true)} className={pastille(mensuel)}>Mois</button>
              </div>
              {!mensuel && (
                <div className="mt-4 flex items-center gap-3">
                  <button type="button" aria-label="Une heure de moins" disabled={heures <= 1} onClick={() => setHeures(heures - 1)} className="btn btn-circle size-10 border-0 bg-base-200 lg:size-8"><Minus className="size-4" /></button>
                  <input type="range" min={1} max={24} value={heures} onChange={(e) => setHeures(Number(e.target.value))} aria-label="Durée en heures" className="range range-neutral range-sm flex-1" />
                  <button type="button" aria-label="Une heure de plus" disabled={heures >= 24} onClick={() => setHeures(heures + 1)} className="btn btn-circle size-10 border-0 bg-base-200 lg:size-8"><Plus className="size-4" /></button>
                  <span className="w-10 text-right text-sm font-semibold">{heures} h</span>
                </div>
              )}
            </div>

            <div>
              <p className={libelle}>Place · {places ? `${libres.length} libre${libres.length > 1 ? "s" : ""}` : "…"}</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {libres.map((p) => (
                  <button key={p.id} data-puce type="button" aria-pressed={p.id === place?.id} onClick={() => setChoisie(p.id)}
                    aria-label={`Place ${p.numero}${p.pmr ? ", réservée aux handicapés" : ""}`}
                    className={`${pastille(p.id === place?.id)} flex shrink-0 items-center gap-1`}>
                    {p.numero}{p.pmr && <Accessibility className="size-3.5" />}
                  </button>
                ))}
                {places && !libres.length && <p className="text-sm">Complet. Passez à la zone suivante.</p>}
              </div>
            </div>

            <div className="rounded-2xl bg-base-200 p-4">
              <p className="text-xs text-base-content/60">Fin de la réservation</p>
              <p data-calcul className="text-sm font-semibold first-letter:uppercase">{creneauValide ? complete(fin) : "—"}</p>
              <p className="mt-3 text-xs text-base-content/60">Montant estimé</p>
              <p data-calcul className="text-xl font-semibold">{total === null ? "—" : fcfa(total)}</p>
              {journee && <p className="mt-2 flex items-center gap-1 text-xs font-semibold"><Info className="size-3.5" />Forfait journée appliqué : il revient moins cher.</p>}
              <p className="mt-2 text-xs text-base-content/60">{actualise ? `Places vues à ${heure(actualise)}. ` : ""}Votre créneau sera vérifié à la confirmation.</p>
            </div>

            <div data-barre className={`${barre} mt-auto`}>
              <button type="button" disabled={!place || !creneauValide} onClick={() => setEtape("plaque")} className="btn btn-primary h-11 flex-1 text-sm lg:h-9">
              {place ? <>Continuer<ChevronRight className="size-5" /></> : "Aucune place libre"}
              </button>
            </div>
          </div>
        )}

        {zone && !recu && etape === "plaque" && (
          <form data-ecran onSubmit={(e) => { e.preventDefault(); if (plaque.trim()) setEtape("recap"); }} className="flex flex-1 flex-col gap-6">
            <div>
              <h1 className={titre}>Votre plaque</h1>
              <p className="mt-2 text-sm text-base-content/60">Elle permet à l’agent de reconnaître votre véhicule.</p>
            </div>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-base-300 p-5 focus-within:border-neutral hover:bg-base-200">
              {lecture ? <span className="loading loading-spinner loading-lg" /> : <Camera className="size-8" />}
              <span className="font-bold">{lecture ? "Lecture en cours…" : "Scanner la plaque"}</span>
              <span className="text-xs text-base-content/55">De près, bien droite, sans reflet</span>
              <input type="file" accept="image/*" capture="environment" onChange={scanner} disabled={lecture} className="sr-only" />
            </label>
            <div className="divider my-0 text-sm">ou saisissez-la</div>
            <input required value={plaque} onChange={(e) => setPlaque(e.target.value)} aria-label="Plaque d’immatriculation" placeholder="LT 123 AB"
              autoCapitalize="characters" maxLength={15} className="input h-12 w-full rounded-xl text-center text-lg font-semibold tracking-widest uppercase" />
            {avis && <p aria-live="polite" className="text-center text-sm">{avis}</p>}
            <div data-barre className={`${barre} mt-auto`}>
              <button type="submit" disabled={lecture || !plaque.trim()} className="btn btn-primary h-11 flex-1 text-sm lg:h-9">Continuer<ChevronRight className="size-5" /></button>
            </div>
          </form>
        )}

        {zone && !recu && etape === "recap" && (
          <form data-ecran onSubmit={reserver} className="flex flex-1 flex-col gap-6">
            <h1 className={titre}>Tout est correct ?</h1>
            <div className="rounded-2xl bg-base-200 p-4">
              <p className="text-xs text-base-content/60">Début{prevu ? "" : " · maintenant"}</p>
              <p className="text-sm font-semibold first-letter:uppercase">{creneauValide ? complete(depart) : "Heure passée"}</p>
              <p className="mt-3 text-xs text-base-content/60">Fin · {dureeTexte}</p>
              <p className="text-base font-semibold first-letter:uppercase">{creneauValide ? complete(fin) : "—"}</p>
            </div>
            <dl className="divide-y divide-base-200 rounded-2xl border border-base-300 px-4 text-sm">
              {([["Lieu", zone.properties.nom, "zones"], ["Type", nomType(zone.properties.type), "zones"], ["Quartier", zone.properties.quartier, "zones"], ["Place", place ? `n° ${place.numero}` : "—", "place"], ["Plaque", plaque.toUpperCase(), "plaque"]] as const).map(([t, v, cible]) => (
                <div key={t} className="flex min-h-12 items-center justify-between gap-3">
                  <dt className="text-base-content/60">{t}</dt>
                  <dd className="ml-auto truncate font-semibold">{v}</dd>
                  <button type="button" onClick={() => { setEtape(cible); if (cible === "zones") { setZoneId(null); setPlaces(null); } }} aria-label={`Modifier ${t}`} className="link min-h-11 text-xs">Modifier</button>
                </div>
              ))}
            </dl>
            <p className="flex items-baseline justify-between rounded-2xl bg-base-200 p-4"><span className="text-sm">Montant estimé</span><span className="text-xl font-semibold">{total === null ? "—" : fcfa(total)}</span></p>
            <p className="flex gap-2 text-xs text-base-content/55"><Info className="size-4 shrink-0" />Aucun paiement n’est demandé à cette étape. Vérifiez bien la plaque : une erreur peut invalider votre réservation.</p>
            {!place && <p className="text-center text-sm text-error">Plus de place libre ici.</p>}
            <div data-barre className={`${barre} mt-auto`}>
              <button type="submit" disabled={envoi || !place} className="btn btn-primary h-11 flex-1 text-sm lg:h-9">
                {envoi ? <span className="loading loading-spinner" /> : "Réserver"}
              </button>
            </div>
          </form>
        )}
        </div>
      </section>
    </main>
  );
}