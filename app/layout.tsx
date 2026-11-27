import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Marie Cerulis — Naturopathie & énergétique",
    template: "%s · Marie Cerulis",
  },
  description:
    "Un accompagnement en naturopathie et en énergétique, à votre rythme. Consultations en visioconférence pour les francophones du monde entier.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{process.env.APP_TEST_MODE === "true" && <div className="test-banner">Version de test — utilisez des données fictives. Paiement, e-mails et visioconférence à connecter.</div>}{children}</body>
    </html>
  );
}
