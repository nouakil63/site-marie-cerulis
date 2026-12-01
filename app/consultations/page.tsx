import { getSettings } from "@/lib/server";
import { getSiteContent } from "@/lib/content-server";
import { Shell, Benefits } from "@/components/Shell";
import { Text, ContentImage } from "@/components/SiteEditor";
import { getServices, weeklySummary, consultationMode } from "@/lib/model";
export const metadata = { title: "Les accompagnements & tarifs" };
export const dynamic = "force-dynamic";
export default async function Consultations() {
  const [settings, content] = await Promise.all([getSettings(), getSiteContent()]);
  const services = getServices(settings, content).filter((service) => service.enabled);
  return <Shell><main id="contenu">
    <div className="page-intro-wrap"><div className="page-intro" data-cms-section="consultations"><span className="overline"><Text section="consultations" field="label" /></span><h1><Text section="consultations" field="title" /></h1><p><Text section="consultations" field="body" /></p></div></div>
    <section className="section consultation-list">{services.map((s) => <article key={s.id} data-cms-section={`service-${s.id}`}>
      <div><ContentImage section={`service-${s.id}`} className="service-image" width={900} height={600} loading="lazy" decoding="async" /><span className="overline"><Text section={`service-${s.id}`} field="subtitle" /></span><h2><Text section={`service-${s.id}`} field="name" /></h2></div>
      <div><p><Text section={`service-${s.id}`} field="description" /></p><p className="price-line"><strong>{s.price} €</strong><span>{s.durationLabel} · {consultationMode(s.id).label}</span></p><a className="button" href={`/rendez-vous?consultation=${s.id}`}><Text section="consultations" field="button" /></a></div>
    </article>)}</section><Benefits />
    <section className="section faq" data-cms-section="faq"><h2><Text section="faq" field="title" /></h2>{[1,2,3,4,5].map((n) => <details key={n}><summary><Text section="faq" field={`question${n}`} /></summary><p>{n === 3 ? `${weeklySummary(settings)} (heure de Paris). Des plages supplémentaires peuvent être ouvertes dans le calendrier.` : <Text section="faq" field={`answer${n}`} />}</p></details>)}</section>
  </main></Shell>;
}
