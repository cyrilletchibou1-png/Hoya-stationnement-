import Link from "next/link";
import Avatar from "@/components/Avatar";
import BoutonQuitter from "@/components/BoutonQuitter";
import BoutonTheme from "@/components/BoutonTheme";
import PositionActuelle from "@/components/PositionActuelle";
import { getProfil } from "@/lib/session";

const ROLES = {
  client: {
    nom: "Usager", titre: "Besoin de vous garer\u00a0?", texte: "Trouvez une zone et créez votre ticket.",
    lien: "/stationnement", action: "Stationner",
    droits: ["Consulter les zones et les tarifs", "Créer et payer un ticket", "Consulter une quittance"],
  },
  agent: {
    nom: "Agent communal", titre: "Contrôle terrain", texte: "Réseau communal ou VPN obligatoire.",
    lien: "/agent", action: "Contrôler",
    droits: ["Vérifier une plaque", "Voir l’occupation des places", "Enregistrer arrivées et départs"],
  },
};

const I = {
  retour: "M19 12H5m7-7-7 7 7 7",
  suite: "m9 5 7 7-7 7",
  cle: "M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6zM9 12l2 2 4-4",
  horloge: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  theme: "M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18",
  cadenas: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  doc: "M6 3h9l4 4v14H6zM9 12h7M9 16h7",
  langue: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18",
};

function Icone({ d, className = "size-5 text-base-content/55" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
      strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const LIGNE = "flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-sm font-medium";
const SURVOL = "cursor-pointer transition hover:bg-base-200";

const Pastille = ({ d }: { d: string }) => (
  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-base-200">
    <Icone d={d} className="size-4" />
  </span>
);

const Groupe = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <section>
    <h2 className="mb-2 px-2 text-xs font-medium text-base-content/60">{titre}</h2>
    <div className="rounded-2xl bg-base-100 p-2">{children}</div>
  </section>
);

function Lien({ href, icone, texte }: { href: string; icone: string; texte: string }) {
  return (
    <Link href={href} className={`group ${LIGNE} ${SURVOL}`}>
      <Pastille d={icone} />
      <span className="flex-1">{texte}</span>
      <Icone d={I.suite} className="size-4 text-base-content/30 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

export default async function Page() {
  const profil = await getProfil();
  const role = ROLES[profil.role === "agent" ? "agent" : "client"];

  return (
    <div className="min-h-dvh bg-base-200 [&_*]:shadow-none">
      <main style={{ "--depth": 0 } as React.CSSProperties} className="mx-auto max-w-xl px-4 py-4 lg:max-w-4xl lg:px-8 lg:py-8">
        <header className="mb-4 flex items-center gap-2 lg:mb-6">
          <Link href="/home" aria-label="Retour" className="btn btn-circle btn-ghost -ml-2 size-10 text-base-content">
            <Icone d={I.retour} className="size-5" />
          </Link>
          <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">Profil</h1>
        </header>

        <div className="grid items-start gap-4 lg:grid-cols-[18rem_1fr] lg:gap-6">
          <div className="space-y-4 lg:sticky lg:top-8">
            <section className="flex items-center gap-3 rounded-2xl bg-base-100 p-4">
              <Avatar profil={profil} className="size-12 text-base" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{profil.nom || "Mon compte"}</p>
                <p className="truncate text-xs text-base-content/60">{profil.email}</p>
                <span className="badge badge-sm mt-1 border-0 bg-base-200 font-medium">{role.nom}</span>
              </div>
            </section>

            <PositionActuelle />

            <section className="rounded-2xl bg-base-100 p-4">
              <p className="text-sm font-semibold">{role.titre}</p>
              <p className="mt-1 text-xs text-base-content/60">{role.texte}</p>
              <Link href={role.lien} className="btn btn-primary btn-block mt-3 h-11 text-sm lg:h-9">
                {role.action} <Icone d={I.suite} className="size-4" />
              </Link>
            </section>
          </div>

          <div className="space-y-6">
            <Groupe titre="Mon activité">
              <Lien href="/vehicules" icone="M3 13l2-6h14l2 6v5H3zM3 13h18M7 18v2M17 18v2" texte="Mes véhicules" />
              <Lien href="/historique" icone={I.horloge} texte="Mon historique" />
              <details className="group">
                <summary className={`${LIGNE} ${SURVOL} list-none [&::-webkit-details-marker]:hidden`}>
                  <Pastille d={I.cle} />
                  <span className="flex-1">Mes autorisations</span>
                  <Icone d={I.suite} className="size-4 text-base-content/30 transition-transform group-open:rotate-90" />
                </summary>
                <ul className="mx-3 mt-1 mb-2 space-y-2 rounded-2xl bg-base-200 p-4 text-sm">
                  {role.droits.map((d) => <li key={d} className="flex gap-2"><span className="text-success">✓</span>{d}</li>)}
                </ul>
              </details>
            </Groupe>

            <Groupe titre="Préférences">
              <div className={LIGNE}>
                <Pastille d={I.theme} />
                <span className="flex-1">Thème</span>
                <BoutonTheme />
              </div>
              <div className={LIGNE}>
                <Pastille d={I.langue} />
                <span className="flex-1">Langue</span>
                <span className="text-base-content/50">Français</span>
              </div>
            </Groupe>

            <Groupe titre="Informations légales">
              <Lien href="/confidentialite" icone={I.cadenas} texte="Politique de confidentialité" />
              <Lien href="/conditions" icone={I.doc} texte="Conditions d’utilisation" />
            </Groupe>

            <div className="lg:flex lg:justify-end [&>button]:w-full lg:[&>button]:w-auto lg:[&>button]:px-8">
              <BoutonQuitter />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}