import PageLegale from "@/components/PageLegale";

export default function Page() {
  return <PageLegale titre="Politique de confidentialité" sections={[
    ["Responsable du traitement", "[Nom de la commune ou de l’exploitant, adresse et contact à compléter]."],
    ["Données collectées", "Nom, adresse e-mail et adresse de la photo du compte Google ; plaque du véhicule, tickets, montants et références de paiement. Pour les agents : actions effectuées et constats, avec leur position si elle est enregistrée."],
    ["Finalités", "Gérer le stationnement, produire les quittances, contrôler les véhicules et suivre les recettes."],
    ["Destinataires", "Les services habilités de la commune et des impôts, selon leur rôle. La connexion passe par Google."],
    ["Stockage sur votre appareil", "Un témoin de session pour rester connecté, un témoin de sécurité et le choix du thème."],
    ["Durée de conservation", "[Durées à fixer pour les comptes, les tickets et les journaux]."],
    ["Vos droits", "La loi n° 2024/017 du 23 décembre 2024 encadre vos données. Pour demander leur accès, leur correction ou leur suppression, écrivez à [adresse de contact]."],
  ]} />;
}
