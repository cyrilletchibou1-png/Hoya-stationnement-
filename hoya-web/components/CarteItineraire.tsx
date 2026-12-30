"use client";

import "leaflet/dist/leaflet.css";
import "./CarteItineraire.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";

type Props = {
  centre: { lat: number; lon: number };
  ici: { lat: number; lon: number } | null;
  parkings: { id: number; nom: string; lat: number; lon: number; capacite: number; libres?: number | null }[];
  choisi: number | null;
  vedette: number | null; // mis en avant sans recentrer la carte
  onChoisir: (id: number) => void;
  trace: [number, number][] | null;
  margeGauche: number; // largeur masquée par le panneau flottant
  margeDroite: number;
  favoris: number[];
};

const texteLibres = (n: number) => (n <= 0 ? "Complet" : `${n} libre${n > 1 ? "s" : ""}`);

export default function CarteItineraire({ centre, ici, parkings, choisi, vedette, onChoisir, trace, margeGauche, margeDroite, favoris }: Props) {
  const boite = useRef<HTMLDivElement>(null);
  const [carte, setCarte] = useState<{ L: typeof Leaflet; map: Leaflet.Map; couche: Leaflet.LayerGroup } | null>(null);
  // Les parkings sont recalculés à chaque rendu : on ne redessine que s'ils changent vraiment
  const cle = parkings.map((p) => `${p.id}:${p.libres}`).join();
  // Total des places non occupées, seulement pour les zones dont on connaît l'occupation
  const connus = parkings.filter((p) => p.libres != null);
  const total = connus.reduce((n, p) => n + Math.max(0, p.libres ?? 0), 0);

  useEffect(() => {
    let map: Leaflet.Map | undefined;
    let annule = false;
    // Leaflet a besoin de window : chargement côté navigateur uniquement
    import("leaflet").then((module) => {
      if (annule || !boite.current) return;
      const L = (module.default ?? module) as typeof Leaflet;
      map = L.map(boite.current, { zoomControl: false }).setView([centre.lat, centre.lon], 14);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap">Corriger la carte</a>',
      }).addTo(map);
      map.attributionControl.setPosition("bottomright");
      setCarte({ L, map, couche: L.layerGroup().addTo(map) });
    });
    return () => { annule = true; map?.remove(); setCarte(null); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    carte?.map.setView([centre.lat, centre.lon], 14);
  }, [carte, centre.lat, centre.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!carte) return;
    const { L, couche } = carte;
    couche.clearLayers();
    if (trace) {
      // Liseré clair sous le trait : le trajet reste lisible sur toutes les rues
      L.polyline(trace, { className: "trajet-bord", weight: 11, opacity: 1, interactive: false }).addTo(couche);
      L.polyline(trace, { className: "trajet", weight: 6, opacity: 1, interactive: false }).addTo(couche);
    }
    if (ici) L.marker([ici.lat, ici.lon], {
      interactive: false,
      icon: L.divIcon({ className: "", iconSize: [18, 18], html:
        '<span class="relative block size-[18px]"><span class="absolute inset-0 animate-ping rounded-full bg-info opacity-60"></span><span class="relative block size-full rounded-full border-[3px] border-white bg-info"></span></span>' }),
    }).addTo(couche);
    parkings.forEach((p) => {
      const actif = p.id === (choisi ?? vedette);
      const plein = p.libres != null && p.libres <= 0;
      const couleur = plein ? "text-error" : favoris.includes(p.id) ? "text-secondary" : actif ? "text-primary" : "text-neutral";
      const encre = plein ? "text-error-content" : favoris.includes(p.id) ? "text-secondary-content" : actif ? "text-primary-content" : "text-neutral-content";
      const [l, h] = actif ? [46, 56] : [34, 42];
      // Toutes les épingles disent combien de places restent ; la sélection ajoute le nom
      const places = p.libres == null ? `${p.capacite} places` : texteLibres(p.libres);
      const nom = document.createElement("span");
      nom.textContent = actif ? `${p.nom} · ${places}` : places; // texte brut, jamais interprété comme HTML
      L.marker([p.lat, p.lon], {
        title: `${p.nom} : ${places}`,
        zIndexOffset: actif ? 1000 : 0,
        icon: L.divIcon({
          className: "epingle", iconSize: [l, h], iconAnchor: [l / 2, h],
          html: `<svg viewBox="0 0 34 42" width="${l}" height="${h}" class="${couleur}" aria-hidden="true"><path d="M17 1C8.2 1 1 8 1 16.7 1 28 17 41 17 41s16-13 16-24.3C33 8 25.8 1 17 1z" fill="currentColor" stroke="white" stroke-width="2"/></svg><span class="absolute inset-x-0 top-0 grid place-items-center font-bold ${encre} ${actif ? "h-[45px] text-sm" : "h-[34px] text-xs"}">${plein ? "✕" : Number(p.libres ?? p.capacite)}</span>`,
        }),
      }).bindTooltip(nom, { direction: "top", offset: [0, -h], permanent: true, className: "etiquette" })
        .on("click", () => onChoisir(p.id)).addTo(couche);
    });
  }, [carte, cle, choisi, vedette, trace, favoris, ici?.lat, ici?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cadrer sur l'itinéraire, sinon centrer le parking choisi dans la partie visible
  useEffect(() => {
    if (!carte) return;
    const marges = { animate: false, paddingTopLeft: [margeGauche + 40, 40] as [number, number], paddingBottomRight: [margeDroite + 40, 40] as [number, number] };
    if (trace) { carte.map.fitBounds(trace, marges); return; }
    const p = parkings.find((x) => x.id === choisi);
    if (p) carte.map.fitBounds([[p.lat, p.lon]], { ...marges, maxZoom: 16 });
  }, [carte, choisi, trace]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative h-full w-full">
      <div ref={boite} className="carte h-full w-full" />
      {connus.length > 0 && (
        <p aria-live="polite" className="pointer-events-none absolute top-3 left-1/2 z-[1000] -translate-x-1/2 whitespace-nowrap rounded-full border border-base-300 bg-base-100 px-3 py-1.5 text-xs font-semibold">
          {total} place{total > 1 ? "s" : ""} libre{total > 1 ? "s" : ""} · {connus.length} zone{connus.length > 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}