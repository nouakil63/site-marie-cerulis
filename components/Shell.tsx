"use client";
import { useState } from "react";
import { Menu, X, Waves, Video, Globe2, Leaf } from "lucide-react";
import { usePathname } from "next/navigation";
export function Header() {
  const [open, setOpen] = useState(false),
    path = usePathname();
  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="Marie Cerulis, accueil">
        <Waves strokeWidth={1.2} />
        <span>
          Marie Cerulis<small>Naturopathie & énergétique</small>
        </span>
      </a>
      <button
        className="menu-button icon-button"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={open}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav
        className={open ? "nav open" : "nav"}
        aria-label="Navigation principale"
      >
        <a className={path === "/" ? "active" : ""} href="/">
          Accueil
        </a>
        <a className={path === "/a-propos" ? "active" : ""} href="/a-propos">
          À propos
        </a>
        <a
          className={path === "/consultations" ? "active" : ""}
          href="/consultations"
        >
          Les accompagnements
        </a>
        <a className={path.startsWith("/blog") ? "active" : ""} href="/blog">
          Le journal
        </a>
        <a className="button small" href="/rendez-vous">
          Prendre rendez-vous
        </a>
      </nav>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <a className="brand" href="/">
          <Waves strokeWidth={1.2} />
          <span>
            Marie Cerulis<small>Naturopathie & énergétique</small>
          </span>
        </a>
        <p>
          Un espace pour vous.
          <br />
          Un lien avec le vivant.
        </p>
        <div>
          <a href="/consultations">Les accompagnements</a>
          <a href="/blog">Le journal</a>
          <a href="/rendez-vous">Prendre rendez-vous</a>
        </div>
      </div>
      <p className="medical-note">
        Les accompagnements proposés s’inscrivent dans une démarche de bien-être
        et ne remplacent pas une consultation ou un traitement médical.
      </p>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Marie Cerulis</span>
        <a href="/confidentialite">Confidentialité & mentions légales</a>
        <a href="/admin">Espace Marie</a>
      </div>
    </footer>
  );
}
export function Benefits() {
  return (
    <div className="benefits">
      <span>
        <Video />
        Consultations en visioconférence
      </span>
      <span>
        <Globe2 />
        Partout dans le monde, en français
      </span>
      <span>
        <Leaf />
        Un accompagnement à votre rythme
      </span>
    </div>
  );
}
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      <Header />
      {children}
      <Footer />
    </>
  );
}
