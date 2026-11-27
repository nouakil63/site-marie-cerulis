import { Shell } from "@/components/Shell";
export const metadata = { title: "Confidentialité & mentions légales" };
export default function Legal() {
  return (
    <Shell>
      <main id="contenu" className="article">
        <h1>
          Confidentialité
          <br />& informations pratiques.
        </h1>
        <p className="notice">
          Le site est en préparation. Les informations professionnelles et les
          conditions de réservation seront complétées avant son ouverture aux
          clients.
        </p>
        <h2>Vos informations</h2>
        <p>
          Le formulaire de réservation demande votre identité, votre adresse de
          facturation, votre e-mail et le motif de votre consultation. Ces
          informations servent à organiser votre rendez-vous et sont accessibles
          uniquement aux personnes autorisées dans l’espace de Marie.
        </p>
        <p>
          Pour le motif, indiquez simplement ce que vous souhaitez aborder. Ne
          transmettez pas de dossier médical ni de détail sensible dans ce
          formulaire.
        </p>
        <h2>Paiement & visioconférence</h2>
        <p>
          Le règlement est prévu via BRED / Systempay. Le site ne collecte ni ne
          conserve les numéros de carte bancaire. Le lien de visioconférence est
          créé avec Google Meet lors de la confirmation.
        </p>
        <h2>Informations à finaliser</h2>
        <p>
          Raison sociale, adresse professionnelle, numéro d’immatriculation,
          coordonnées de contact, hébergeur, durée de conservation des données,
          droits et point de contact, conditions de vente, politique
          d’annulation et informations relatives au droit de rétractation seront
          précisés avant l’activation des réservations.
        </p>
        <h2>Navigation</h2>
        <p>
          Le site n’utilise pas de publicité ni de suivi publicitaire. L’accès à
          l’espace d’administration utilise une authentification sécurisée.
        </p>
      </main>
    </Shell>
  );
}
