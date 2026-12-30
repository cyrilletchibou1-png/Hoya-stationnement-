"use client";

import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map } from "leaflet";
import { Crosshair, LocateFixed, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type Repere = { id: number; lat: number; lon: number; nom: string; info: string; capacite: number };
type Point = { lat: number; lon: number; precision?: number };

export default function CartePosition({ centre, ville, ici, horsZone, parkings, choisi, onChoisir, className }: {
  centre: Point; ville: string; ici: Point | null; horsZone: boolean; parkings: Repere[];
  choisi: number | null; onChoisir: (id: number) => void; className: string;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const carte = useRef<Map | null>(null);
  const reperes = useRef<LayerGroup | null>(null);
  const [prete, setPrete] = useState(false);
  const cle = JSON.stringify(parkings);
  // Hors des villes couvertes, la carte reste sur la ville choisie
  const moi = ici && !horsZone ? ici : null;

  useEffect(() => {
    let annule = false;
    let observateur: ResizeObserver | undefined;
    import("leaflet").then((L) => {
      if (annule || !boite.current) return;
      const m = L.map(boite.current, { zoomControl: false }).setView([centre.lat, centre.lon], 14);
      // Fond OpenStreetMap France : libellés en français (usage de développement)
      L.tileLayer("https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png", {
        attribution: "© contributeurs OpenStreetMap, fond OSM France", maxZoom: 20,
      }).addTo(m);
      L.control.zoom({ position: "bottomright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" }).addTo(m);
      L.control.scale({ imperial: false }).addTo(m);
      reperes.current = L.layerGroup().addTo(m);
      observateur = new ResizeObserver(() => m.invalidateSize());
      observateur.observe(boite.current);
      carte.current = m;
      setPrete(true);
    });
    return () => { annule = true; observateur?.disconnect(); carte.current?.remove(); carte.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cible = parkings.find((p) => p.id === choisi);
  const lat = cible?.lat ?? moi?.lat ?? centre.lat;
  const lon = cible?.lon ?? moi?.lon ?? centre.lon;
  useEffect(() => {
    if (prete) carte.current?.setView([lat, lon], cible ? 17 : moi ? 16 : 14);
  }, [prete, lat, lon]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!prete) return;
    import("leaflet").then((L) => {
      const groupe = reperes.current;
      if (!groupe) return;
      groupe.clearLayers();
      if (ici) {
        L.circle([ici.lat, ici.lon], { radius: ici.precision ?? 0, weight: 1, color: "#1d4ed8", fillOpacity: 0.1 }).addTo(groupe);
        L.marker([ici.lat, ici.lon], { icon: L.divIcon({
          className: "", iconSize: [20, 20],
          html: '<span class="relative flex size-5"><span class="absolute inset-0 animate-ping rounded-full bg-blue-500/60"></span><span class="relative size-5 rounded-full border-[3px] border-white bg-blue-600 shadow-lg"></span></span>',
        }) }).bindTooltip("Vous êtes ici").addTo(groupe);
      }
      (JSON.parse(cle) as Repere[]).forEach((p) => {
        const actif = p.id === choisi;
        // Contenu construit en texte : aucun nom n'est interprété comme du HTML
        const fiche = document.createElement("div");
        const titre = document.createElement("strong");
        titre.textContent = p.nom;
        const lien = document.createElement("a");
        lien.href = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
        lien.target = "_blank";
        lien.rel = "noreferrer";
        lien.textContent = "Itinéraire →";
        fiche.append(titre, document.createElement("br"), p.info, document.createElement("br"), `${p.capacite} places`, document.createElement("br"), lien);
        const marque = L.marker([p.lat, p.lon], { title: p.nom, zIndexOffset: actif ? 1000 : 0, icon: L.divIcon({
          className: "", iconSize: [58, 34], iconAnchor: [29, 40], popupAnchor: [0, -38],
          html: `<span class="relative flex h-[34px] w-[58px] items-center justify-center gap-1 rounded-full border-2 text-xs font-black shadow-lg ${actif ? "scale-110 border-yellow-400 bg-neutral-900 text-yellow-400" : "border-neutral-900 bg-yellow-400 text-neutral-900"}">P · ${Number(p.capacite)}<span class="absolute -bottom-1.5 size-2.5 rotate-45 ${actif ? "bg-neutral-900" : "bg-yellow-400"}"></span></span>`,
        }) }).bindPopup(fiche).on("click", () => onChoisir(p.id)).addTo(groupe);
        if (actif) marque.openPopup();
      });
    });
  }, [prete, cle, choisi, ici, onChoisir]);

  const flottant = "btn btn-sm rounded-full border-base-300 bg-base-100 shadow-lg";

  return (
    <div className={`relative isolate z-0 overflow-hidden ${className}`}>
      <div ref={boite} aria-label={`Carte des parkings à ${ville}`}
        className="size-full [[data-theme=hoya-dark]_&_.leaflet-tile]:brightness-75 [[data-theme=hoya-dark]_&_.leaflet-tile]:contrast-110" />
      <div className="absolute inset-x-3 top-3 z-[1000] flex flex-wrap items-start justify-between gap-2">
        <span className={`${flottant} pointer-events-none font-bold`}>{ville} · {parkings.length} parking{parkings.length > 1 ? "s" : ""}</span>
        <span className="flex gap-2">
          <button type="button" className={flottant} onClick={() => carte.current?.setView([centre.lat, centre.lon], 14)}>
            <Crosshair className="size-4" /> {ville}
          </button>
          {ici && (
            <button type="button" className={flottant} onClick={() => carte.current?.setView([ici.lat, ici.lon], 16)}>
              <LocateFixed className="size-4" /> Moi
            </button>
          )}
        </span>
      </div>
      {horsZone && (
        <p role="status" className="alert alert-warning absolute inset-x-3 bottom-9 z-[1000] mr-12 py-2 text-xs shadow-lg">
          <TriangleAlert className="size-4" /> Votre position est hors de la zone couverte. La carte affiche {ville}.
        </p>
      )}
    </div>
  );
}
