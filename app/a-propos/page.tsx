import { Shell } from "@/components/Shell";
import { Text, ContentImage } from "@/components/SiteEditor";
import BotanicalAccent from "@/components/BotanicalAccent";
export const metadata = { title: "À propos" };
export default function About() {
  return <Shell><main id="contenu">
    <section className="about-page section" data-cms-section="about"><div>
      <span className="overline"><Text section="about" field="label" /></span><h1><Text section="about" field="title" /></h1>
      <p className="lead"><Text section="about" field="lead" /></p><p><Text section="about" field="first" /></p><p><Text section="about" field="second" /></p>
      <a className="button" href="/consultations"><Text section="about" field="button" /></a>
    </div><div className="about-portrait"><ContentImage section="about" /><BotanicalAccent placement="about" /></div></section>
    <section className="section values" data-cms-section="values"><h2><Text section="values" field="title" /></h2><div>{["first","second","third"].map((key) => <article key={key}><h3><Text section="values" field={`${key}Title`} /></h3><p><Text section="values" field={`${key}Body`} /></p></article>)}</div></section>
  </main></Shell>;
}
