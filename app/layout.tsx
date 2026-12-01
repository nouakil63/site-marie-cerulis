import SiteEditor from "@/components/SiteEditor";
import { getSiteContent } from "@/lib/content-server";
import { adminAllowed } from "@/lib/server";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Marie Gueuns — Naturopathie & énergétique",
    template: "%s · Marie Gueuns",
  },
  description:
    "Un accompagnement en naturopathie et en énergétique, à votre rythme. Consultations en visio et soins énergétiques à distance pour les francophones du monde entier.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [content, canEdit] = await Promise.all([getSiteContent(), adminAllowed()]);
  return (
    <html lang="fr">
      <body><SiteEditor initial={content} canEdit={canEdit}>{process.env.APP_TEST_MODE === "true" && <div className="test-banner">Version de test — utilisez des données fictives. Paiement et e-mails à connecter.</div>}{children}</SiteEditor></body>
    </html>
  );
}
