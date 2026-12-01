import { getSiteContent } from "@/lib/content-server";
import { Text } from "@/components/SiteEditor";
import { getSettings } from "@/lib/server";
import { getServices } from "@/lib/model";
import { Shell } from "@/components/Shell";
import BookingFlow from "@/components/BookingFlow";
export const metadata = { title: "Prendre rendez-vous" };
export const dynamic = "force-dynamic";
export default async function BookingPage() {
  const [settings, content] = await Promise.all([getSettings(), getSiteContent()]);
  return (
    <Shell>
      <main id="contenu" className="booking-page">
        <div className="page-intro compact" data-cms-section="booking">
          <span className="overline"><Text section="booking" field="label" /></span>
          <h1><Text section="booking" field="title" /></h1>
          <p><Text section="booking" field="body" /></p>
        </div>
        <BookingFlow initialServices={getServices(settings, content).filter((service) => service.enabled)} horizonDays={settings.horizonDays} />
      </main>
    </Shell>
  );
}
