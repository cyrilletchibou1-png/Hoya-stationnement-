"use client";
import { useEffect, useRef, useState } from "react";

export default function Carte({ zones, choisie, onChoisir }) {
  const boite = useRef(null);
  const carte = useRef(null);
  const [L, setL] = useState(null);

  useEffect(() => {
    let annule = false;
    import("leaflet").then(({ default: leaflet }) => {
      if (annule) return;
      carte.current = leaflet.map(boite.current).setView([4.05, 9.7], 13);
      // Tuiles de développement : prévoir un fournisseur en production
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© contributeurs OpenStreetMap", maxZoom: 19,
      }).addTo(carte.current);
      setL(leaflet);
    });
    return () => { annule = true; carte.current?.remove(); };
  }, []);

  useEffect(() => {
    if (!L) return;
    const groupe = L.layerGroup().addTo(carte.current);
    zones.forEach(({ geometry, properties: z }) => {
      const [lon, lat] = geometry.coordinates;
      L.circleMarker([lat, lon], {
        radius: z.id === choisie ? 16 : 11, weight: 4, color: "#1250a0",
        fillColor: z.id === choisie ? "#f2c200" : "#fff", fillOpacity: 1,
      }).on("click", () => onChoisir(z.id)).addTo(groupe);
    });
    return () => { groupe.remove(); };
  }, [L, zones, choisie, onChoisir]);

  return <div ref={boite} className="carte" aria-label="Carte des zones de stationnement" />;
}
