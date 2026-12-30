"use client";

import { Bookmark, Check, ChevronDown, LayoutGrid, LocateFixed, MapPin, Navigation, Route, Search, SearchX, SlidersHorizontal, SquareParking, Warehouse, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CarteItineraire from "@/components/CarteItineraire";
import { get } from "@/lib/api";
import { calculerItineraire, type Itineraire } from "@/lib/Itineraire";

type Point = { lat: number; lon: number; precision?: number };
type Ville = { id: number; nom: string; latitude: number; longitude: number };
type Zone = {
  geometry: { coordinates: [number, number] };
  properties: { id: number; nom: string; type: string; quartier: string; capacite: number; libres?: number | null };
};

// Distance à vol d'oiseau en km (formule de haversine)
function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const position = (z: Zone): Point => ({ lat: z.geometry.coordinates[1], lon: z.geometry.coordinates[0] });
const lisible = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace(".", ",")} km`);

const TYPES = [
  { valeur: "", nom: "Tous", Icone: LayoutGrid },
  { valeur: "VOIRIE", nom: "Voirie", Icone: SquareParking },
  { valeur: "HORS_VOIRIE", nom: "Parking", Icone: Warehouse },
];
const FORFAITS = { HEURE: "heure", JOUR: "jour", MOIS: "mois" } as const;

// libres absent : l’API ne connaît pas l’occupation, on n’invente rien
function occupation({ capacite, libres }: Zone["properties"]) {
  if (libres == null) return { texte: `${capacite} places au total`, classe: "badge-ghost" };
  if (libres <= 0) return { texte: "Complet", classe: "badge-error" };
  const presque = libres <= Math.max(1, Math.round(capacite * 0.2));
  return { texte: `${libres} libre${libres > 1 ? "s" : ""} / ${capacite}`, classe: presque ? "badge-warning" : "badge-success" };
}
const complet = (z: Zone) => z.properties.libres != null && z.properties.libres <= 0;

// Mettez ici le nom de votre application
const NOM_APP = "Hoya";

export default function RechercheParking({ prenom }: { prenom: string }) {
  const router = useRouter();
  const [type, setType] = useState("");
  const [destination, setDestination] = useState<number | null>(null);
  const [route, setRoute] = useState<Itineraire | null>(null);
  const [erreurRoute, setErreurRoute] = useState("");
  const [large, setLarge] = useState(false);
  const [minimum, setMinimum] = useState(0);
  const [forfait, setForfait] = useState<keyof typeof FORFAITS>("HEURE");
  const [tarifs, setTarifs] = useState<Record<string, number>>({});
  const [texte, setTexte] = useState("");
  const [tri, setTri] = useState("distance");
  const [favoris, setFavoris] = useState<number[]>([]);
  const [choisi, setChoisi] = useState<number | null>(null);
  const [villes, setVilles] = useState<Ville[]>([]);
  const [zones, setZones] = useState<Zone[] | null>(null);
  const [quartiers, setQuartiers] = useState<{ id: number; nom: string }[]>([]);
  const [selection, setSelection] = useState<string[]>([]); // quartiers cochés ; vide = tous
  const [filtres, setFiltres] = useState(false); // panneau ouvert
  const [chercheQuartier, setChercheQuartier] = useState("");
  const [libresSeulement, setLibresSeulement] = useState(false);
  const [ici, setIci] = useState<Point | null>(null);
  const [localisation, setLocalisation] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    Promise.all([get<{ villes: Ville[] }>("villes/"), get<{ features: Zone[]; tarifs: Record<string, number> }>("zones/")])
      .then(([v, z]) => { setVilles(v.villes); setZones(z.features); setTarifs(z.tarifs); })
      .catch((e) => setErreur(e.message));
    // Les places libres changent : on actualise les zones toutes les 30 secondes
    const minuterie = setInterval(() => {
      get<{ features: Zone[]; tarifs: Record<string, number> }>("zones/")
        .then((z) => { setZones(z.features); setTarifs(z.tarifs); })
        .catch(() => {});
    }, 30000);
    return () => clearInterval(minuterie);
  }, []);

  // Les favoris restent sur cet appareil
  useEffect(() => {
    try { setFavoris(JSON.parse(localStorage.getItem("favoris") ?? "[]")); } catch {}
  }, []);

  function basculerFavori(id: number) {
    const suite = favoris.includes(id) ? favoris.filter((f) => f !== id) : [...favoris, id];
    setFavoris(suite);
    try { localStorage.setItem("favoris", JSON.stringify(suite)); } catch {}
  }

  useEffect(() => {
    localiser();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const ecran = window.matchMedia("(min-width: 1024px)");
    const suivre = () => setLarge(ecran.matches);
    suivre();
    ecran.addEventListener("change", suivre);
    return () => ecran.removeEventListener("change", suivre);
  }, []);

  // Itinéraire de ma position vers le parking demandé
  useEffect(() => {
    setRoute(null);
    setErreurRoute("");
    const zone = zones?.find((z) => z.properties.id === destination);
    if (!zone || !ici) return;
    const arret = new AbortController();
    calculerItineraire(ici, position(zone), arret.signal)
      .then(setRoute)
      .catch((e) => { if (e.name !== "AbortError") setErreurRoute("Itinéraire introuvable. Réessayez."); });
    return () => arret.abort();
  }, [destination, ici, zones !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ville la plus proche, à moins de 40 km ; sinon la première ville couverte
  const proche = ici && [...villes].sort((a, b) =>
    distance(ici, { lat: a.latitude, lon: a.longitude }) - distance(ici, { lat: b.latitude, lon: b.longitude }))[0];
  const couverte = !!ici && !!proche && distance(ici, { lat: proche.latitude, lon: proche.longitude }) < 40;
  const detectee = couverte ? proche : null;
  // La ville suit la position ; à défaut, la première ville couverte
  const ville = detectee ?? villes[0];
  const surPlace = !!detectee;

  useEffect(() => {
    if (!ville) return;
    get<{ quartiers: { id: number; nom: string }[] }>(`villes/${ville.id}/quartiers/`)
      .then((d) => setQuartiers(d.quartiers))
      .catch((e) => setErreur(e.message));
  }, [ville?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function localiser() {
    setErreur("");
    if (!navigator.geolocation) return setErreur("La localisation n’est pas disponible sur cet appareil.");
    setLocalisation(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIci({ lat: coords.latitude, lon: coords.longitude, precision: coords.accuracy });
        setLocalisation(false);
      },
      (e) => {
        setErreur(e.code === 1 ? "Autorisez la localisation dans votre navigateur." : "Position introuvable. Réessayez.");
        setLocalisation(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function tracer(id: number) {
    setChoisi(id);
    setDestination(id);
    if (!ici) localiser();
    window.scrollTo({ top: 0 });
  }

  function reinitialiser() {
    setType("");
    setMinimum(0);
    setSelection([]);
    setLibresSeulement(false);
    setChercheQuartier("");
    setTexte("");
    setChoisi(null);
  }

  const noms = new Set(quartiers.map((q) => q.nom));
  const simple = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  // Zones qui passent les filtres, avant le choix des quartiers : elles servent aux compteurs
  const base = (zones ?? []).filter(({ properties: z }) => noms.has(z.quartier) &&
    (!type || z.type === type) && z.capacite >= minimum && (!libresSeulement || z.libres == null || z.libres > 0));
  const resultats = base
    .filter(({ properties: z }) => (!selection.length || selection.includes(z.quartier)) &&
      simple(`${z.nom} ${z.quartier}`).includes(simple(texte)))
    .map((z) => ({ ...z, km: ici && surPlace ? distance(ici, position(z)) : null }))
    .sort((a, b) => (tri === "places" ? (b.properties.libres ?? -1) - (a.properties.libres ?? -1)
      : tri === "distance" ? (a.km ?? 0) - (b.km ?? 0) : 0) || a.properties.nom.localeCompare(b.properties.nom));
  // Pour chaque quartier : nombre de zones, places libres et zone la plus proche
  const bilan = [...noms].map((nom) => {
    const siennes = base.filter((z) => z.properties.quartier === nom);
    const connues = siennes.every((z) => z.properties.libres != null);
    return {
      nom,
      zones: siennes.length,
      libres: connues ? siennes.reduce((n, z) => n + (z.properties.libres ?? 0), 0) : null,
      km: ici && surPlace && siennes.length ? Math.min(...siennes.map((z) => distance(ici, position(z)))) : null,
    };
  }).sort((a, b) => Number(!a.zones) - Number(!b.zones) || (a.km ?? 0) - (b.km ?? 0) || a.nom.localeCompare(b.nom));
  const actifs = selection.length + (type ? 1 : 0) + (minimum ? 1 : 0) + (libresSeulement ? 1 : 0);
  function cocher(nom: string) {
    setSelection((s) => (s.includes(nom) ? s.filter((n) => n !== nom) : [...s, nom]));
    setChoisi(null);
  }
  const centre = { lat: ville?.latitude ?? 4.05, lon: ville?.longitude ?? 9.7 };
  // Mes favoris de la ville affichée, même si les filtres les masquent dans la liste
  const mesFavoris = (zones ?? []).filter((z) => noms.has(z.properties.quartier) && favoris.includes(z.properties.id));
  // La fiche montre le parking choisi, sinon le premier de la liste
  const fiche = [...resultats, ...mesFavoris].find((z) => z.properties.id === choisi) ?? resultats.find((z) => !complet(z)) ?? resultats[0];
  const surCarte = [...resultats, ...mesFavoris.filter((f) => !resultats.some((r) => r.properties.id === f.properties.id))];
  const cible = destination ?? fiche?.properties.id;
  const prix = (f: keyof typeof FORFAITS) => (tarifs[f] ? `${tarifs[f].toLocaleString("fr-FR")} FCFA` : "—");

  const seGarer = fiche && (
    <button type="button" disabled={complet(fiche)} onClick={() => router.push(`/stationnement?zone=${fiche.properties.id}`)} className="btn btn-primary btn-block h-11 rounded-full text-sm lg:h-9">
      <Navigation className="size-4 shrink-0" /><span className="truncate">{complet(fiche) ? "Complet · choisissez une autre zone" : `Se garer · ${fiche.properties.nom}`}</span>
    </button>
  );

  function choisir(id: number) {
    setChoisi(id);
    setDestination(null);
    // La liste suit le choix fait sur la carte ; sur téléphone, la fiche et son bouton viennent au milieu de l’écran
    requestAnimationFrame(() => document.getElementById(`zone-${id}`)?.scrollIntoView({ block: large ? "nearest" : "center" }));
  }

  return (
    <main style={{ "--depth": 0 } as React.CSSProperties} className="relative flex min-h-dvh flex-col bg-base-100 lg:block lg:h-dvh [&_*]:!animate-none [&_*]:shadow-none [&_*]:!transition-none">
      <div data-lenis-prevent className="relative isolate z-0 h-56 lg:absolute lg:inset-0 lg:h-auto">
        <CarteItineraire centre={centre} ici={ici} choisi={destination ?? choisi} vedette={fiche?.properties.id ?? null}
          favoris={favoris} onChoisir={choisir} trace={route?.points ?? null} margeGauche={large ? 376 : 0} margeDroite={large ? 312 : 0}
          parkings={surCarte.map((z) => ({ ...position(z), id: z.properties.id, nom: z.properties.nom, capacite: z.properties.capacite, libres: z.properties.libres }))} />
      </div>

      <section aria-label="Itinéraire" className={`${destination === null ? "hidden lg:block " : ""}z-10 border-b border-base-300 bg-base-100 p-4 lg:absolute lg:top-3 lg:right-3 lg:max-h-[calc(100%-9rem)] lg:w-72 lg:overflow-y-auto lg:rounded-2xl lg:border`}>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Route className="size-4" />Itinéraire</h2>
          {destination !== null && (
            <button type="button" onClick={() => setDestination(null)} aria-label="Effacer l’itinéraire" className="btn btn-ghost btn-circle btn-xs"><X className="size-4" /></button>
          )}
        </div>

        <button type="button" onClick={localiser} disabled={localisation} className="input mt-3 h-11 w-full cursor-pointer border-0 bg-base-200 lg:h-9">
          <LocateFixed className="size-4 opacity-50" />
          <span className="text-sm">{localisation ? "Localisation…" : ici ? "Ma position" : "Activer ma position"}</span>
        </button>
        <label className="select mt-2 h-11 w-full border-0 bg-base-200 text-base lg:h-9 lg:text-sm">
          <MapPin className="size-4 opacity-50" aria-hidden="true" />
          <select aria-label="Arrivée" value={cible ?? ""} onChange={(e) => choisir(Number(e.target.value))}>
            {surCarte.map((z) => <option key={z.properties.id} value={z.properties.id}>{z.properties.nom}</option>)}
          </select>
        </label>
        <button type="button" disabled={cible === undefined || !ici} onClick={() => cible !== undefined && tracer(cible)} className="btn btn-neutral btn-block mt-3 h-11 text-sm lg:h-9">
          <Navigation className="size-4" /> Tracer l’itinéraire
        </button>

        {destination !== null && erreurRoute && <p role="alert" className="mt-3 text-sm text-error">{erreurRoute}</p>}
        {destination !== null && ici && !route && !erreurRoute && <p className="mt-3 text-xs text-base-content/60">Calcul du trajet…</p>}
        {destination !== null && route && (
          <>
            <p className="mt-4 text-xl font-semibold">{route.minutes} min <span className="text-xs font-medium text-base-content/60">{lisible(route.km)}</span></p>
            <p className="text-xs opacity-60">En voiture, sans le trafic en direct</p>
            <ol className="mt-3 text-xs">
              {route.etapes.map((e, i) => (
                <li key={i} className="flex gap-3 border-t border-base-200 py-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-base-200 text-xs font-semibold">{i + 1}</span>
                  <span className="flex-1">{e.texte}</span>
                  {e.metres > 0 && <span className="shrink-0 opacity-60">{lisible(e.metres / 1000)}</span>}
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      <aside className="z-10 flex flex-col bg-base-100 lg:absolute lg:inset-y-3 lg:left-3 lg:w-[22rem] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-base-300">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
          <p className="flex items-center gap-2 text-sm font-semibold"><SquareParking className="size-5 text-primary" />{NOM_APP}</p>
          <button type="button" onClick={localiser} disabled={localisation} className={`btn h-10 rounded-full border-0 text-xs font-medium lg:h-8 ${ici ? "btn-ghost" : "bg-base-200"}`}>
            <LocateFixed className="size-4" />
            {localisation ? "Localisation…" : ici ? "Position captée" : "Ma position"}
          </button>
        </div>

        <div id="defilement" className="min-h-0 flex-1 space-y-4 px-4 pb-4 pt-1 lg:overflow-y-auto">
          {erreur && <p role="alert" className="alert alert-error text-sm">{erreur}</p>}
          {zones === null && !erreur && <p className="rounded-xl bg-base-200 p-4 text-sm">Chargement…</p>}

              <label className="input h-11 w-full rounded-full border-0 bg-base-200 lg:h-9">
                <Search className="size-4 opacity-50" aria-hidden="true" />
                <input type="search" value={texte} onChange={(e) => { setTexte(e.target.value); setChoisi(null); }} aria-label="Rechercher" className="text-base lg:text-sm" placeholder="Où voulez-vous vous garer ?" />
              </label>
              <div>
                <button type="button" aria-expanded={filtres} aria-controls="filtres" onClick={() => setFiltres(!filtres)}
                  className="btn h-11 w-full justify-start border-0 bg-base-200 text-sm font-medium lg:h-9">
                  <SlidersHorizontal className="size-4" />Quartiers et filtres
                  {actifs > 0 && <span className="badge badge-neutral badge-sm">{actifs}</span>}
                  <ChevronDown className={`ml-auto size-4 ${filtres ? "rotate-180" : ""}`} />
                </button>

                {!filtres && selection.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selection.map((n) => (
                      <button key={n} type="button" onClick={() => cocher(n)} aria-label={`Retirer ${n}`}
                        className="btn btn-neutral h-9 rounded-full px-3 text-xs font-medium lg:h-7">{n}<X className="size-3.5" /></button>
                    ))}
                  </div>
                )}

                {filtres && (
                  <div id="filtres" className="mt-2 space-y-4 rounded-xl border border-base-300 p-3">
                    <div>
                      <p className="mb-2 text-xs font-medium text-base-content/60">Quartiers · {ville?.nom}</p>
                      <label className="input h-11 w-full border-0 bg-base-200 lg:h-9">
                        <Search className="size-4 opacity-50" aria-hidden="true" />
                        <input type="search" value={chercheQuartier} onChange={(e) => setChercheQuartier(e.target.value)}
                          aria-label="Chercher un quartier" placeholder="Chercher un quartier" className="text-base lg:text-sm" />
                      </label>
                      <ul data-lenis-prevent className="mt-2 max-h-56 overflow-y-auto">
                        {bilan.filter((q) => simple(q.nom).includes(simple(chercheQuartier))).map((q) => {
                          const coche = selection.includes(q.nom);
                          return (
                            <li key={q.nom}>
                              <button type="button" role="checkbox" aria-checked={coche} disabled={!q.zones && !coche} onClick={() => cocher(q.nom)}
                                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-2 text-left hover:bg-base-200 disabled:cursor-default disabled:opacity-40">
                                <span className={`grid size-4 shrink-0 place-items-center rounded border ${coche ? "border-neutral bg-neutral text-neutral-content" : "border-base-300"}`}>
                                  {coche && <Check className="size-3" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium">{q.nom}</span>
                                  <span className="block text-xs text-base-content/60">
                                    {q.zones ? `${q.zones} zone${q.zones > 1 ? "s" : ""}${q.libres === null ? "" : ` · ${q.libres} libre${q.libres > 1 ? "s" : ""}`}` : "Aucune zone"}
                                  </span>
                                </span>
                                {q.km !== null && <span className="shrink-0 text-xs font-semibold">{lisible(q.km)}</span>}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 text-sm">
                      Seulement avec des places libres
                      <input type="checkbox" checked={libresSeulement} onChange={(e) => { setLibresSeulement(e.target.checked); setChoisi(null); }} className="toggle toggle-sm" />
                    </label>

                    <div>
                      <p className="mb-2 text-xs font-medium text-base-content/60">Type</p>
                      <div className="grid grid-cols-3 gap-2">
                        {TYPES.map(({ valeur, nom, Icone }) => (
                          <button key={nom} type="button" aria-pressed={type === valeur} onClick={() => { setType(valeur); setChoisi(null); }}
                            className={`btn h-10 border-0 text-xs font-medium lg:h-8 ${type === valeur ? "btn-neutral" : "bg-base-200"}`}><Icone className="size-4" />{nom}</button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="flex justify-between text-xs">Capacité minimale <b>{minimum} places</b></p>
                      <input type="range" min={0} max={100} step={5} value={minimum} aria-label="Capacité minimale"
                        onChange={(e) => { setMinimum(Number(e.target.value)); setChoisi(null); }} className="range range-neutral range-xs mt-2 w-full" />
                    </div>

                    <div className="flex gap-2">
                      <button type="button" onClick={reinitialiser} className="btn h-11 border-0 bg-base-200 text-sm font-medium lg:h-9">Effacer</button>
                      <button type="button" onClick={() => setFiltres(false)} className="btn btn-neutral h-11 flex-1 text-sm lg:h-9">
                        Voir {resultats.length} zone{resultats.length > 1 ? "s" : ""}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="shrink-0 text-sm font-semibold">Choisissez votre zone</h2>
                  <select aria-label="Trier" value={tri} onChange={(e) => setTri(e.target.value)} className="select select-ghost select-sm w-auto text-xs">
                    <option value="distance">Les plus proches</option><option value="places">Plus de places libres</option><option value="nom">Nom</option>
                  </select>
                </div>
                {zones !== null && resultats.length === 0 && (
                  <div className="flex flex-col items-center gap-2 py-4">
                    <SearchX className="size-6 opacity-30" />
                    <p className="text-sm opacity-60">Aucun parking pour ces filtres.</p>
                    <button type="button" onClick={reinitialiser} className="btn h-10 border-0 bg-base-200 text-sm lg:h-8">Réinitialiser</button>
                  </div>
                )}
                <ul className="mt-2 space-y-2">
                  {(fiche && !resultats.some((r) => r.properties.id === fiche.properties.id)
                    ? [{ ...fiche, km: ici && surPlace ? distance(ici, position(fiche)) : null }, ...resultats] : resultats).map((z) => {
                    const { id, nom, capacite } = z.properties;
                    const horsVoirie = z.properties.type === "HORS_VOIRIE";
                    const Type = horsVoirie ? Warehouse : SquareParking;
                    const actif = fiche?.properties.id === id;
                    const favori = favoris.includes(id);
                    return (
                      <li key={id} id={`zone-${id}`} className={`rounded-xl border ${actif ? "border-neutral bg-base-200/60" : "border-base-200"}`}>
                        <button type="button" onClick={() => choisir(id)} aria-pressed={actif} className="flex w-full cursor-pointer items-center gap-3 p-3 text-left">
                          <span className={`grid size-4 shrink-0 place-items-center rounded-full border ${actif ? "border-neutral" : "border-base-300"}`}>
                            {actif && <span className="size-2 rounded-full bg-neutral" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{nom}</span>
                            <span className="flex items-center gap-1 text-xs opacity-60">
                              <Type className="size-3.5 shrink-0" /><span className="truncate">{horsVoirie ? "Parking" : "Voirie"} · {z.properties.quartier}</span>
                            </span>
                            <span className={`badge badge-soft badge-sm mt-1 font-medium ${occupation(z.properties).classe}`}>{occupation(z.properties).texte}</span>
                          </span>
                          {z.km !== null && <span className="shrink-0 text-xs font-semibold">{lisible(z.km)}</span>}
                        </button>
                        {actif && <div className="px-3 pb-3 lg:hidden">{seGarer}</div>}
                        {actif && (
                          <div className="flex items-center gap-2 px-3 pb-3">
                            <div className="grid flex-1 grid-cols-3 gap-1" role="group" aria-label="Forfait">
                              {(Object.keys(FORFAITS) as (keyof typeof FORFAITS)[]).map((f) => (
                                <button key={f} type="button" aria-pressed={forfait === f} onClick={() => setForfait(f)}
                                  className={`cursor-pointer rounded-lg py-1 ${forfait === f ? "bg-neutral text-neutral-content" : "bg-base-200"}`}>
                                  <span className="block text-xs capitalize opacity-70">{FORFAITS[f]}</span>
                                  <span className="block truncate text-xs font-semibold">{prix(f)}</span>
                                </button>
                              ))}
                            </div>
                            <button type="button" onClick={() => basculerFavori(id)} aria-pressed={favori}
                              aria-label={favori ? "Retirer des favoris" : "Ajouter aux favoris"} className="btn btn-ghost btn-circle btn-sm">
                              <Bookmark className={`size-5 ${favori ? "fill-secondary text-secondary" : "opacity-40"}`} />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
        </div>

        {seGarer && <div className="hidden border-t border-base-300 px-4 py-3 lg:block">{seGarer}</div>}

        <section className="shrink-0 border-t border-base-300 p-4" aria-label="Mes favoris">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Bookmark className="size-4 fill-secondary text-secondary" />Mes favoris ({mesFavoris.length})</h2>
          {mesFavoris.length === 0 ? (
            <p className="mt-2 text-xs opacity-60">Touchez le signet d’un parking pour le retrouver ici.</p>
          ) : (
            <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {mesFavoris.map((z) => (
                <li key={z.properties.id} className="shrink-0">
                  <button type="button" onClick={() => choisir(z.properties.id)}
                    className="w-36 cursor-pointer rounded-xl border border-secondary/40 bg-secondary/10 p-2 text-left">
                    <span className="block truncate text-sm font-semibold">{z.properties.nom}</span>
                    <span className="block truncate text-xs opacity-60">{occupation(z.properties).texte}{ici && surPlace ? ` · ${lisible(distance(ici, position(z)))}` : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </main>
  );
}