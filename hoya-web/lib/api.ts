export type Profil = { nom: string; email: string; photo: string; role: "agent" | "client" };

async function lire<T>(reponse: Response): Promise<T> {
  const data = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new Error(data.erreur ?? "Le service ne répond pas. Réessayez.");
  return data as T;
}

export const get = async <T>(chemin: string) =>
  lire<T>(await fetch(`/api/client/${chemin}`, { cache: "no-store" }));

export async function post<T>(chemin: string, corps: object = {}) {
  const { jeton } = await get<{ jeton: string }>("auth/csrf/");
  return lire<T>(await fetch(`/api/client/${chemin}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRFToken": jeton },
    body: JSON.stringify(corps),
  }));
}
