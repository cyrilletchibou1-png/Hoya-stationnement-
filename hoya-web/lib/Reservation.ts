import { post } from "@/lib/api";

// post() ajoute le jeton CSRF et passe par le relais /api/client/
export async function reserverPlace(zoneId: number, placeId: number, plaque: string, forfait: string, quantite: number, debut: string): Promise<{ expire_le: string }> {
  const data = await post<{ expire_le?: string }>(`zones/${zoneId}/places/${placeId}/reserver/`, { plaque, forfait, quantite, debut })
    .catch((e) => {
      // fetch lève une TypeError quand le serveur est injoignable
      throw e instanceof TypeError ? new Error("Serveur injoignable. Vérifiez votre connexion.") : e;
    });
  // Jamais de confirmation sans réponse claire du serveur
  if (!data.expire_le) throw new Error("La réservation n’a pas pu être enregistrée.");
  return { expire_le: data.expire_le };
}