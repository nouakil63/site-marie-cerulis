import { Shell } from "@/components/Shell";
import { Text } from "@/components/SiteEditor";
export const metadata = { title: "Confidentialité & mentions légales" };
export default function Legal() {
  return <Shell><main id="contenu" className="article" data-cms-section="legal">
    <h1><Text section="legal" field="title" /></h1><p className="notice"><Text section="legal" field="notice" /></p>
    <h2><Text section="legal" field="dataTitle" /></h2><p><Text section="legal" field="data" /></p><p><Text section="legal" field="reason" /></p>
    {["payment","details","navigation"].map((key) => <section key={key}><h2><Text section="legal" field={`${key}Title`} /></h2><p><Text section="legal" field={key} /></p></section>)}
  </main></Shell>;
}
