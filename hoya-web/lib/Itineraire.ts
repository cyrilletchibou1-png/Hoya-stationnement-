// Itinéraire routier calculé par OSRM.
// Le serveur public ci-dessous sert aux essais (1 requête/s au maximum, sans garantie).
const SERVEUR = process.env.NEXT_PUBLIC_OSRM_URL ?? "https://router.project-osrm.org";

export type LatLon = { lat: number; lon: number };
export type Etape = { texte: string; metres: number };
export type Itineraire = { points: [number, number][]; km: number; minutes: number; etapes: Etape[] };

type Pas = { name: string; distance: number; maneuver: { type: string; modifier?: string; exit?: number } };

const SENS: Record<string, string> = {
  left: "à gauche", right: "à droite",
  "slight left": "légèrement à gauche", "slight right": "légèrement à droite",
  "sharp left": "franchement à gauche", "sharp right": "franchement à droite",
};

function phrase({ name, maneuver: m }: Pas) {
  const rue = name ? ` sur ${name}` : "";
  if (m.type === "depart") return `Partez${rue}`;
  if (m.type === "arrive") return "Vous êtes arrivé";
  if (m.type === "roundabout" || m.type === "rotary")
    return `Au rond-point, prenez la ${m.exit === 1 ? "1re" : `${m.exit ?? ""}e`} sortie${rue}`;
  if (m.modifier === "uturn") return `Faites demi-tour${rue}`;
  const sens = SENS[m.modifier ?? ""];
  return sens ? `Tournez ${sens}${rue}` : `Continuez tout droit${rue}`;
}

export async function calculerItineraire(de: LatLon, a: LatLon, signal?: AbortSignal): Promise<Itineraire> {
  const url = `${SERVEUR}/route/v1/driving/${de.lon},${de.lat};${a.lon},${a.lat}?overview=full&geometries=geojson&steps=true`;
  const reponse = await fetch(url, { signal });
  const data = await reponse.json().catch(() => null);
  if (!reponse.ok || data?.code !== "Ok") throw new Error("Itinéraire introuvable. Réessayez.");
  const route = data.routes[0];
  return {
    points: route.geometry.coordinates.map(([lon, lat]: [number, number]) => [lat, lon]),
    km: route.distance / 1000,
    minutes: Math.max(1, Math.round(route.duration / 60)),
    etapes: route.legs[0].steps.map((p: Pas) => ({ texte: phrase(p), metres: p.distance })),
  };
}