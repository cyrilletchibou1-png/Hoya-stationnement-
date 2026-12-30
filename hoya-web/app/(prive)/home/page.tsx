import RechercheParking from "@/components/RechercheParking";
import { getProfil } from "@/lib/session";

export default async function Home() {
  const profil = await getProfil();
  return <RechercheParking prenom={profil.nom.split(" ")[0]} />;
}
