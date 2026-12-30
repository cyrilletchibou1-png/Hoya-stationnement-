import PageLegale from "@/components/PageLegale";

export default function Page() {
  return <PageLegale titre="Conditions d’utilisation" sections={[
    ["Objet", "Hoya permet de gérer le stationnement public à Douala."],
    ["Compte", "La connexion se fait avec un compte Google. Vous êtes responsable de son usage."],
    ["Tickets", "La plaque saisie doit être exacte. La durée commence au paiement. Un ticket ne réserve pas une place."],
    ["Tarifs et paiement", "Le montant est affiché avant le paiement. Les conditions de remboursement restent à préciser."],
    ["Usages interdits", "Fraude, fausse plaque, accès au compte d’autrui ou tentative de perturber le service."],
    ["Contact et litiges", "[Contact, procédure de réclamation et juridiction compétente à compléter]."],
  ]} />;
}
