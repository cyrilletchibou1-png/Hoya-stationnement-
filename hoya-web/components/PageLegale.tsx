import Link from "next/link";

export default function PageLegale({ titre, sections }: { titre: string; sections: [string, string][] }) {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/profil" className="link text-sm">Retour</Link>
      <h1 className="mt-3 text-3xl font-black">{titre}</h1>
      <div role="note" className="alert alert-warning mt-4 text-sm">
        Projet de texte : à compléter et à faire valider par un juriste avant publication.
      </div>
      {sections.map(([t, texte]) => (
        <section key={t} className="mt-6">
          <h2 className="text-lg font-bold">{t}</h2>
          <p className="mt-1 text-base-content/80">{texte}</p>
        </section>
      ))}
    </main>
  );
}
