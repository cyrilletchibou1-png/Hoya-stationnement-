"use client";

import type { Map, CircleMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Building2, Clock, Crosshair, Globe, MapPin, Signpost } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Adresse : service public d’OpenStreetMap, pour un usage léger seulement
// (https://operations.osmfoundation.org/policies/nominatim/)
const GEOCODE = process.env.NEXT_PUBLIC_GEOCODE_URL ?? "https://nominatim.openstreetmap.org/reverse";
type Adresse = { pays?: string; ville?: string; quartier?: string; rue?: string };

// Distance approximative en mètres, suffisante sur de courtes longueurs
const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  111320 * Math.hypot(b.lat - a.lat, (b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180));

// Heure en direct et position de l’usager sur une très petite carte
export default function PositionActuelle() {
  const boite = useRef<HTMLDivElement>(null);
  const [heure, setHeure] = useState<Date | null>(null); // null côté serveur
  const [position, setPosition] = useState<{ lat: number; lon: number; precision: number } | null>(null);
  const [refusee, setRefusee] = useState(false);

  useEffect(() => {
    setHeure(new Date());
    const horloge = setInterval(() => setHeure(new Date()), 1000);
    return () => clearInterval(horloge);
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) { setRefusee(true); return; }
    const suivi = navigator.geolocation.watchPosition(
      ({ coords }) => { setRefusee(false); setPosition({ lat: coords.latitude, lon: coords.longitude, precision: coords.accuracy }); },
      () => setRefusee(true),
      { enableHighAccuracy: true },
    );
    return () => navigator.geolocation.clearWatch(suivi);
  }, []);

  const [adresse, setAdresse] = useState<Adresse | null>(null);
  const [echec, setEchec] = useState(false);
  const [repere, setRepere] = useState<{ lat: number; lon: number } | null>(null);
  // L’adresse n’est redemandée qu’après 150 m, pour ménager le service
  useEffect(() => {
    if (position) setRepere((r) => (r && metres(r, position) < 150 ? r : { lat: position.lat, lon: position.lon }));
  }, [position]);
  useEffect(() => {
    if (!repere) return;
    const arret = new AbortController();
    // Une seconde d’attente : jamais plus d’une demande par seconde
    const attente = setTimeout(() => {
      fetch(`${GEOCODE}?format=jsonv2&zoom=17&accept-language=fr&lat=${repere.lat}&lon=${repere.lon}`, { signal: arret.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then(({ address: a }) => {
          setEchec(false);
          setAdresse({
            pays: a?.country,
            ville: a?.city ?? a?.town ?? a?.village ?? a?.municipality,
            quartier: a?.neighbourhood ?? a?.suburb ?? a?.quarter ?? a?.city_district,
            rue: a?.road,
          });
        })
        .catch(() => { if (!arret.signal.aborted) setEchec(true); });
    }, 1000);
    return () => { clearTimeout(attente); arret.abort(); };
  }, [repere]);

  const attendu = refusee || echec ? "—" : "Recherche…";
  const infos = [
    { Icone: Globe, nom: "Pays", valeur: adresse?.pays },
    { Icone: Building2, nom: "Ville", valeur: adresse?.ville },
    { Icone: MapPin, nom: "Quartier", valeur: adresse?.quartier },
    { Icone: Signpost, nom: "Rue", valeur: adresse?.rue },
    { Icone: Crosshair, nom: "Précision", valeur: position ? `± ${Math.round(position.precision)} m` : undefined },
  ];

  const carte = useRef<{ map: Map; point: CircleMarker } | null>(null);
  useEffect(() => {
    if (!position) return;
    let annule = false;
    // Leaflet n’est chargé que dans le navigateur
    import("leaflet").then((L) => {
      if (annule || !boite.current) return;
      const ici: [number, number] = [position.lat, position.lon];
      if (!carte.current) {
        const map = L.map(boite.current, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false }).setView(ici, 16);
        map.attributionControl.setPrefix(false);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map);
        const point = L.circleMarker(ici, { radius: 7, weight: 3, color: "#fff", fillColor: "#0ea5e9", fillOpacity: 1 }).addTo(map);
        carte.current = { map, point };
      } else {
        carte.current.map.setView(ici);
        carte.current.point.setLatLng(ici);
      }
    });
    return () => { annule = true; };
  }, [position]);

  useEffect(() => () => { carte.current?.map.remove(); carte.current = null; }, []);

  return (
    <section aria-label="Votre position et l’heure" className="overflow-hidden rounded-2xl bg-base-100">
      <div className="relative isolate h-28 bg-base-200">
        <div ref={boite} className="absolute inset-0 z-0 !bg-base-200" />
        {!position && (
          <p className="absolute inset-0 grid place-items-center px-4 text-center text-xs text-base-content/60">
            {refusee ? "Autorisez la localisation pour voir votre position." : "Recherche de votre position…"}
          </p>
        )}
      </div>
      <div className="p-4">
        <p className="text-sm font-semibold">Votre position</p>
        <dl className="mt-2 space-y-2">
          {infos.map(({ Icone, nom, valeur }) => (
            <div key={nom} className="flex items-center gap-2 text-xs">
              <Icone className="size-4 shrink-0 text-base-content/55" aria-hidden="true" />
              <dt className="text-base-content/60">{nom}</dt>
              <dd className="ml-auto min-w-0 truncate font-semibold">{valeur ?? (adresse && nom !== "Précision" ? "Non renseigné" : attendu)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex items-center gap-2 border-t border-base-200 pt-3">
          <Clock className="size-4 shrink-0 text-base-content/55" aria-hidden="true" />
          <span className="text-xs text-base-content/60">{heure?.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long" })}</span>
          <time className="ml-auto text-xl font-semibold tabular-nums">{heure ? heure.toLocaleTimeString("fr-FR") : "--:--:--"}</time>
        </div>
      </div>
    </section>
  );
}