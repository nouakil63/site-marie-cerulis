import { Phone } from "lucide-react";
import OceanBackground from "@/components/OceanBackground";
import { Text, ContentImage, PortraitFrame } from "@/components/SiteEditor";
import BotanicalAccent from "@/components/BotanicalAccent";
export default function WelcomeSection() {
  return <section className="welcome" aria-labelledby="welcome-title">
    <OceanBackground />
    <div className="welcome-container">
      <div className="welcome-layout">
        <header className="welcome-heading" data-cms-section="welcome">
          <p className="welcome-eyebrow"><Text section="welcome" field="eyebrow" /></p>
          <h1 id="welcome-title"><Text section="welcome" field="title" /><br /><em><Text section="welcome" field="secondLine" /></em></h1>
          <div className="welcome-rule" aria-hidden="true" />
        </header>
        <aside className="welcome-profile" aria-label="Faire connaissance avec Marie" data-cms-section="portrait">
          <figure className="welcome-portrait">
            <div className="welcome-portrait-scene">
              <PortraitFrame><ContentImage section="portrait" width={1086} height={1448} fetchPriority="high" /></PortraitFrame>
              <BotanicalAccent placement="portrait" />
            </div>
            <figcaption><Text section="portrait" field="name" /><small><Text section="portrait" field="caption" /></small></figcaption>
          </figure>
          <p className="welcome-bio"><Text section="portrait" field="bio" /></p>
          <a className="button light" href="/rendez-vous"><Text section="portrait" field="button" /></a>
          <p className="welcome-visio"><Phone size={16} aria-hidden="true" /><Text section="portrait" field="phone" /></p>
        </aside>
        <div className="welcome-story">
          <div className="welcome-chapter" data-cms-section="approach">
            <p className="welcome-lead"><Text section="approach" field="lead" /></p>
            {["first","second","third","fourth"].map((field) => <p key={field}><Text section="approach" field={field} /></p>)}
          </div>
          {["session","followup"].map((section) => <div key={section} className="welcome-chapter" data-cms-section={section}>
            <span className="welcome-chapter-number"><Text section={section} field="label" /></span>
            <h2><Text section={section} field="title" /></h2>
            <p><Text section={section} field="body" /></p>
          </div>)}
        </div>
      </div>
      <blockquote className="welcome-quote" data-cms-section="quote"><Text section="quote" field="first" /><br /><em><Text section="quote" field="second" /></em></blockquote>
    </div>
  </section>;
}
