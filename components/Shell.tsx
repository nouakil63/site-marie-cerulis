"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X, Waves, Video, Globe2, Heart } from "lucide-react";
import { usePathname } from "next/navigation";
import { Text, useSiteContent } from "@/components/SiteEditor";
import { contentValue } from "@/lib/site-content";
function Brand() { return <><Waves strokeWidth={1.2} /><span><Text section="identity" field="name" /><small><Text section="identity" field="tagline" /></small></span></>; }
export function Header() {
  const [open, setOpen] = useState(false), path = usePathname(), content = useSiteContent();
  return <header className="site-header" data-cms-section="identity">
    <Link className="brand" href="/" aria-label={`${contentValue(content, "identity", "name")}, accueil`}><Brand /></Link>
    <button className="menu-button icon-button" onClick={() => setOpen(!open)} aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} data-cms-controls>{open ? <X /> : <Menu />}</button>
    <nav className={open ? "nav open" : "nav"} aria-label="Navigation principale">
      {[['/', 'home'],['/a-propos','about'],['/consultations','services'],['/blog','journal']].map(([href, field]) => <Link key={href} className={(href === '/blog' ? path.startsWith(href) : path === href) ? "active" : ""} href={href}><Text section="identity" field={field} /></Link>)}
      <Link className="button small" href="/rendez-vous"><Text section="identity" field="booking" /></Link>
    </nav>
  </header>;
}
export function Footer() {
  return <footer className="site-footer" data-cms-section="footer">
    <div className="footer-top"><Link className="brand" href="/" data-cms-section="identity"><Brand /></Link><p><Text section="footer" field="message" /></p><div>
      <Link href="/consultations"><Text section="identity" field="services" /></Link><Link href="/blog"><Text section="identity" field="journal" /></Link><Link href="/rendez-vous"><Text section="identity" field="booking" /></Link>
    </div></div>
    <p className="medical-note"><Text section="footer" field="medical" /></p>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} <Text section="identity" field="name" /></span><Link href="/confidentialite"><Text section="footer" field="legal" /></Link><Link href="/admin">Espace Marie</Link></div>
  </footer>;
}
export function Benefits() { return <div className="benefits" data-cms-section="benefits"><span><Video /><Text section="benefits" field="first" /></span><span><Globe2 /><Text section="benefits" field="second" /></span><span><Heart /><Text section="benefits" field="third" /></span></div>; }
export function Shell({ children }: { children: React.ReactNode }) { return <><Link className="skip-link" href="#contenu">Aller au contenu</Link><Header />{children}<Footer /></>; }
