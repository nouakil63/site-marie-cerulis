import { Shell, Benefits } from "@/components/Shell";
import { getServices, weeklySummary } from "@/lib/model";
import { listPosts, getSettings } from "@/lib/server";
import PostCards from "@/components/PostCards";
import WelcomeSection from "@/components/WelcomeSection";
import { Leaf, Sparkles } from "lucide-react";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [posts, settings] = await Promise.all([listPosts(), getSettings()]);
  const services = getServices(settings).filter((service) => service.enabled);
  return (
    <Shell>
      <main id="contenu">
        <WelcomeSection />
        <Benefits />
        <section className="section services-section">
          <div className="section-heading">
            <div>
              <span className="overline">Les accompagnements</span>
              <h2>Un temps pour vous.</h2>
            </div>
            <p>
              Une première rencontre, puis un chemin
              <br className="desktop" /> qui se construit ensemble.
            </p>
          </div>
          <div className="services-grid">
            {services.map((s, i) => {
              const Icon = s.id === "energetique" ? Sparkles : Leaf;
              return (
                <article className={`service service-${i}`} key={s.id}>
                  <Icon strokeWidth={1.1} />
                  <h3>{s.name}</h3>
                  <p>{s.description}</p>
                  <div className="service-price">
                    <strong>{s.price} €</strong>
                    <span>{s.durationLabel} · En visio</span>
                  </div>
                  <a
                    className="button outline"
                    href={`/rendez-vous?consultation=${s.id}`}
                  >
                    Choisir cet accompagnement
                  </a>
                </article>
              );
            })}
          </div>
          <p className="section-note">
            {weeklySummary(settings)} · Heure de Paris
          </p>
        </section>
        <section className="ocean-break">
          <img
            src="/images/whale.jpg"
            alt="Une baleine à bosse émerge de l’océan"
            loading="lazy"
          />
          <div>
            <span>La nature comme inspiration.</span>
            <h2>
              Il n’y a pas un chemin.
              <br />
              Il y a le vôtre.
            </h2>
          </div>
        </section>
        <section className="section journal-section">
          <div className="section-heading">
            <div>
              <span className="overline">Le journal</span>
              <h2>Au fil du vivant.</h2>
            </div>
            <a className="text-link" href="/blog">
              Tous les articles
            </a>
          </div>
          <PostCards posts={posts.slice(0, 3)} />
        </section>
        <section className="final-cta">
          <span className="overline">Et si vous preniez ce temps ?</span>
          <h2>
            Votre premier pas
            <br />
            commence par une rencontre.
          </h2>
          <p>
            Une consultation en français, depuis le lieu où vous vous sentez
            bien.
          </p>
          <a className="button" href="/rendez-vous">
            Prendre rendez-vous
          </a>
        </section>
      </main>
    </Shell>
  );
}
