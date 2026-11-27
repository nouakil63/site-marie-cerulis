import { getSettings } from "@/lib/server";
import { getServices } from "@/lib/model";
import { Shell } from "@/components/Shell";
import BookingFlow from "@/components/BookingFlow";
export const metadata = { title: "Prendre rendez-vous" };
export const dynamic = "force-dynamic";
export default async function BookingPage() {
  const settings = await getSettings();
  return (
    <Shell>
      <main id="contenu" className="booking-page">
        <div className="page-intro compact">
          <span className="overline">Un moment pour vous</span>
          <h1>Prenons rendez-vous.</h1>
          <p>Choisissez votre accompagnement et le moment qui vous convient.</p>
        </div>
        <BookingFlow initialServices={getServices(settings).filter((service) => service.enabled)} horizonDays={settings.horizonDays} />
      </main>
    </Shell>
  );
}
