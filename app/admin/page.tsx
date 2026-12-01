import Link from "next/link";
import { adminAllowed } from "@/lib/server";
import AdminLogin from "@/components/AdminLogin";
import Admin from "@/components/Admin";
import { Shell } from "@/components/Shell";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Espace Marie",
  robots: { index: false, follow: false },
};
export default async function AdminPage() {
  const allowed = await adminAllowed();
  if (!allowed) {
    return (
      <Shell>
        <main id="contenu" className="article">
          <h1>L’espace de Marie.</h1>
          <p>Connectez-vous pour gérer les rendez-vous, les horaires, les tarifs, les textes, les photos et les articles.</p>
          <AdminLogin />
          <p>
            <Link className="text-link" href="/">
              Revenir au site
            </Link>
          </p>
        </main>
      </Shell>
    );
  }
  return <Admin />;
}
