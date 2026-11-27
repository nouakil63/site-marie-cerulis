import { Video } from "lucide-react";
import OceanBackground from "@/components/OceanBackground";

export default function WelcomeSection() {
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <OceanBackground />
      <div className="welcome-container">
        <div className="welcome-layout">
          <header className="welcome-heading">
            <p className="welcome-eyebrow">Naturopathie & soins énergétiques</p>
            <h1 id="welcome-title">
              Votre équilibre,<br />
              <em>au rythme du vivant.</em>
            </h1>
            <div className="welcome-rule" aria-hidden="true" />
          </header>

          <aside className="welcome-profile" aria-label="Faire connaissance avec Marie">
            <figure className="welcome-portrait">
              <div className="welcome-portrait-halo" aria-hidden="true" />
              <div className="welcome-portrait-frame">
                <img
                  src="/images/marie-portrait.png"
                  alt="Portrait de Marie Geuns"
                  width={1086}
                  height={1448}
                  fetchPriority="high"
                />
              </div>
              <figcaption>Marie<span>À votre écoute.</span></figcaption>
            </figure>
            <p className="welcome-bio">
              Je m’appelle <strong>Marie Geuns</strong> et je suis Naturopathe
              formée par le CNDFI en France, je suis également formée en soins
              énergétiques.
            </p>
            <a className="button light" href="/rendez-vous">Prendre rendez-vous</a>
            <p className="welcome-visio"><Video size={16} aria-hidden="true" /> En visio, où que vous soyez.</p>
          </aside>

          <div className="welcome-story">
            <div className="welcome-chapter">
              <p className="welcome-lead">
                Nous possédons tous un patrimoine génétique, fruit de notre
                héritage. Pourtant, nous ne sommes pas uniquement définis par
                celui-ci.
              </p>
              <p>
                Au fil du temps, notre organisme évolue au gré de nos expériences,
                de notre mode alimentaire et de notre environnement. Notre
                équilibre physiologique dépend de nombreux facteurs liés au
                quotidien, à l’alimentation, au sommeil, à l’activité physique,
                à l’état émotionnel, au stress mais aussi à l’environnement
                extérieur.
              </p>
              <p>
                Toutes ces dimensions sont étroitement liées et participent,
                chacune à leur manière, à notre état de santé et à notre vitalité.
                C’est pourquoi, il est essentiel de considérer chaque personne
                dans sa globalité et dans son unicité en tenant compte de son
                histoire de vie, de son héritage et de ses besoins.
              </p>
              <p>
                C’est dans cette approche que je souhaite vous accompagner.
                Ensemble, nous chercherons à identifier les déséquilibres éventuels
                et les facteurs qui peuvent influencer votre bien-être. Je vous
                proposerai ensuite des conseils personnalisés adaptés à vos besoins.
              </p>
              <p>
                L’objectif est de vous aider à mieux comprendre votre organisme,
                à devenir acteur ou actrice de votre santé et à retrouver, pas à
                pas, votre équilibre physique, émotionnel et énergétique.
              </p>
            </div>

            <div className="welcome-chapter">
              <span className="welcome-chapter-number" aria-hidden="true">01 — La rencontre</span>
              <h2>Comment se déroule<br />la première séance ?</h2>
              <p>
                Le premier rendez-vous consiste en une anamnèse qui dure environ
                1h30 à 2h. Nous prenons le temps d’échanger autour d’une série de
                questions qui me permettent de mieux vous connaître, d’identifier
                vos besoins et de comprendre les facteurs qui peuvent influencer
                votre bien-être. À la suite de cet échange, je vous propose une
                fiche conseil personnalisée et adaptée à vos besoins.
              </p>
            </div>

            <div className="welcome-chapter">
              <span className="welcome-chapter-number" aria-hidden="true">02 — Le chemin ensemble</span>
              <h2>Vous accompagner,<br />pas à pas.</h2>
              <p>
                Je vous propose également de poursuivre le chemin ensemble grâce
                aux suivis en Naturopathie, afin de voir votre évolution. En
                parallèle, je vous propose aussi, dans un suivi, des soins
                énergétiques à distance qui permettent de rééquilibrer vos centres
                énergétiques et de rebooster votre vitalité.
              </p>
            </div>
          </div>
        </div>

        <blockquote className="welcome-quote">
          Prendre soin de soi,<br />
          <em>c’est prendre soin de son corps et de son esprit.</em>
        </blockquote>
      </div>
    </section>
  );
}
