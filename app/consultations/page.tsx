import { getSettings } from "@/lib/server";
import { Shell, Benefits } from "@/components/Shell";
import { durationText, getServices, weeklySummary } from "@/lib/model";
export const metadata = { title: "Les accompagnements & tarifs" };
export const dynamic = "force-dynamic";
export default async function Consultations() {
  const settings = await getSettings();
  const catalog = getServices(settings);
  const services = catalog.filter((service) => service.enabled);
  const first = catalog.find((service) => service.id === "premiere")!;
  return (
    <Shell>
      <main id="contenu">
        <div className="page-intro">
          <span className="overline">Naturopathie & énergétique</span>
          <h1>
            Un accompagnement
            <br />
            qui vous ressemble.
          </h1>
          <p>
            Prendre le temps de se rencontrer. Puis avancer ensemble, à votre
            rythme.
          </p>
        </div>
        <section className="section consultation-list">
          {services.map((s) => (
            <article key={s.id}>
              <div>
                <span className="overline">{s.subtitle}</span>
                <h2>{s.name}</h2>
              </div>
              <div>
                <p>{s.description}</p>
                <p className="price-line">
                  <strong>{s.price} €</strong>
                  <span>{s.durationLabel} · Visioconférence</span>
                </p>
                <a
                  className="button"
                  href={`/rendez-vous?consultation=${s.id}`}
                >
                  Réserver cette consultation
                </a>
              </div>
            </article>
          ))}
        </section>
        <Benefits />
        <section className="section faq">
          <h2>Avant notre rencontre.</h2>
          {[
            [
              "Comment se déroule une consultation à distance ?",
              "Installez-vous dans un endroit calme avec une connexion internet. Le lien Google Meet est transmis avec la confirmation de votre rendez-vous.",
            ],
            [
              "Puis-je réserver depuis un autre pays ?",
              "Oui. Les consultations se déroulent en français, où que vous soyez. Le calendrier indique le fuseau horaire et les tarifs sont exprimés en euros.",
            ],
            [
              "Quels sont les horaires habituels ?",
              `${weeklySummary(settings)} (heure de Paris). Des plages supplémentaires peuvent être ouvertes dans le calendrier.`,
            ],
            [
              "Combien de temps prévoir pour la première rencontre ?",
              `La première consultation dure ${first.durationLabel}. Un créneau de ${durationText(first.duration)} est réservé pour vous laisser le temps nécessaire.`,
            ],
            [
              "Comment se passe le paiement ?",
              "Le paiement en ligne est prévu sur la page sécurisée de BRED / Systempay. La réservation est confirmée après validation du paiement. Les conditions de modification et d’annulation seront communiquées avant l’ouverture des réservations.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
    </Shell>
  );
}
