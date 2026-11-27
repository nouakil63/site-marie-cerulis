import { Shell } from "@/components/Shell";
export const metadata = { title: "À propos" };
export default function About() {
  return (
    <Shell>
      <main id="contenu">
        <section className="about-page section">
          <div>
            <span className="overline">Faire connaissance</span>
            <h1>
              Une rencontre.
              <br />
              Un chemin partagé.
            </h1>
            <p className="lead">
              Je suis Marie Cerulis. Je vous accompagne en naturopathie et en
              énergétique, dans un espace d’écoute qui laisse toute sa place à
              votre histoire.
            </p>
            <p>
              J’aime ce que le vivant nous invite à observer : des rythmes
              différents, des mouvements, des équilibres qui évoluent. L’eau,
              les arbres et le monde marin nourrissent l’univers de cet espace.
            </p>
            <p>
              Chaque accompagnement commence par une rencontre. Nous prenons le
              temps de comprendre vos attentes et de construire la suite
              ensemble, sans chercher à vous faire entrer dans un modèle.
            </p>
            <a className="button" href="/consultations">
              Découvrir les accompagnements
            </a>
          </div>
          <img src="/images/marie.jpg" alt="Portrait de Marie Cerulis" />
        </section>
        <section className="section values">
          <h2>Ce qui guide nos échanges.</h2>
          <div>
            <article>
              <h3>L’écoute</h3>
              <p>
                Un espace pour parler librement, avec respect et sans jugement.
              </p>
            </article>
            <article>
              <h3>Votre singularité</h3>
              <p>
                Une attention portée à votre quotidien, à vos besoins et à vos
                possibilités.
              </p>
            </article>
            <article>
              <h3>Le lien au vivant</h3>
              <p>
                Une invitation à observer vos rythmes et votre relation à ce qui
                vous entoure.
              </p>
            </article>
          </div>
        </section>
      </main>
    </Shell>
  );
}
