import Link from "next/link";
import { Shell } from "@/components/Shell";
export default function ReturnPage() {
  return (
    <Shell>
      <main id="contenu" className="article">
        <h1>
          Le point sur
          <br />
          votre réservation.
        </h1>
        <p>
          Votre paiement est vérifié directement auprès de la banque. Si le
          règlement est accepté et le créneau confirmé, vous recevrez un e-mail
          avec votre lien de visioconférence ou les informations de votre soin énergétique, selon l’accompagnement choisi.
        </p>
        <p>
          Cette page de retour ne constitue pas une confirmation. Vérifiez votre
          boîte de réception et vos courriers indésirables.
        </p>
        <Link className="button" href="/">
          Revenir à l’accueil
        </Link>
      </main>
    </Shell>
  );
}
