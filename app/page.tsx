import Link from "next/link";
import { Shell, Benefits } from "@/components/Shell";
import { getServices, weeklySummary } from "@/lib/model";
import { listPosts, getSettings } from "@/lib/server";
import { getSiteContent } from "@/lib/content-server";
import { Text, ContentImage } from "@/components/SiteEditor";
import PostCards from "@/components/PostCards";
import WelcomeSection from "@/components/WelcomeSection";
import BotanicalAccent from "@/components/BotanicalAccent";
import { Leaf, Sparkles } from "lucide-react";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [posts, settings, content] = await Promise.all([listPosts(), getSettings(), getSiteContent()]);
  const services = getServices(settings, content).filter((service) => service.enabled);
  return <Shell><main id="contenu">
    <WelcomeSection /><Benefits />
    <section className="section services-section botanical-section">
      <BotanicalAccent placement="services" />
      <div className="section-heading" data-cms-section="servicesIntro"><div><span className="overline"><Text section="servicesIntro" field="label" /></span><h2><Text section="servicesIntro" field="title" /></h2></div><p><Text section="servicesIntro" field="body" /></p></div>
      <div className="services-grid">{services.map((s, i) => {
        const Icon = s.id === "energetique" ? Sparkles : Leaf;
        return <article className={`service service-${i}`} key={s.id} data-cms-section={`service-${s.id}`}>
          <Icon strokeWidth={1.1} /><h3><Text section={`service-${s.id}`} field="name" /></h3><p><Text section={`service-${s.id}`} field="description" /></p>
          <div className="service-price"><strong>{s.price} €</strong><span>{s.durationLabel} · Appel, soin & débriefing</span></div>
          <Link className="button outline" href={`/rendez-vous?consultation=${s.id}`}><Text section="servicesIntro" field="button" /></Link>
        </article>;
      })}</div>
      <p className="section-note">{weeklySummary(settings)} · Heure de Paris</p>
    </section>
    <section className="ocean-break" data-cms-section="ocean"><ContentImage section="ocean" loading="lazy" /><div><span><Text section="ocean" field="label" /></span><h2><Text section="ocean" field="title" /></h2></div></section>
    <section className="section journal-section botanical-section"><BotanicalAccent placement="journal" /><div className="section-heading" data-cms-section="journalIntro"><div><span className="overline"><Text section="journalIntro" field="label" /></span><h2><Text section="journalIntro" field="title" /></h2></div><Link className="text-link" href="/blog"><Text section="journalIntro" field="button" /></Link></div><PostCards posts={posts.slice(0, 3)} /></section>
    <section className="final-cta final-cta--botanical" data-cms-section="invitation"><BotanicalAccent placement="invitation" /><span className="overline"><Text section="invitation" field="label" /></span><h2><Text section="invitation" field="title" /></h2><p><Text section="invitation" field="body" /></p><Link className="button" href="/rendez-vous"><Text section="invitation" field="button" /></Link></section>
  </main></Shell>;
}
