import { formatBirthDate } from "./birth-date";
import { syncMeeting } from "./meeting";
import { getSiteContent } from "./content-server";
import {
  database,
  secrets,
  getSettings,
  getBooking,
  HttpError,
} from "./server";
import { getServices, consultationMode, formatDate, formatTime, durationText, type Booking } from "./model";
import { signPayment } from "./payment";
export async function paymentForm(booking: Booking, origin: string) {
  const fields: Record<string, string> = {
    vads_site_id: secrets.BRED_SITE_ID,
    vads_ctx_mode: secrets.BRED_MODE || "TEST",
    vads_trans_id: booking.transaction,
    vads_trans_date: booking.transactionDate,
    vads_amount: String(booking.amount),
    vads_currency: "978",
    vads_version: "V2",
    vads_action_mode: "INTERACTIVE",
    vads_page_action: "PAYMENT",
    vads_payment_config: "SINGLE",
    vads_capture_delay: "0",
    vads_validation_mode: "0",
    vads_order_id: booking.id,
    vads_cust_email: booking.customer.email,
    vads_cust_first_name: booking.customer.firstName,
    vads_cust_last_name: booking.customer.lastName,
    vads_language: "fr",
    vads_url_return: `${origin}/rendez-vous/retour`,
    vads_return_mode: "GET",
  };
  fields.signature = await signPayment(fields, secrets.BRED_KEY);
  return { action: "https://paiement.systempay.fr/vads-payment/", fields };
}
function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
async function sendEmail(
  to: string,
  subject: string,
  text: string,
  key: string,
) {
  if (!secrets.RESEND_API_KEY || !secrets.EMAIL_FROM)
    throw new Error("Les e-mails restent à connecter.");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secrets.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({
      from: secrets.EMAIL_FROM,
      to: [to],
      subject,
      text,
      html: `<div style="font-family:Arial;max-width:600px;color:#153f46;line-height:1.7"><h1 style="font-size:25px">Marie Geuns</h1>${text
        .split("\n")
        .map((l) => `<p>${escapeHtml(l)}</p>`)
        .join("")}</div>`,
    }),
  });
  if (!r.ok) throw new Error("Envoi de l’e-mail à réessayer.");
}
export async function deliverBooking(id: string) {
  const booking = await getBooking(id);
  if (!["confirmed", "manual", "cancelled"].includes(booking.status)) return;
  try {
    const settings = await getSettings();
    if (!settings.email)
      throw new Error("Renseignez l’adresse professionnelle de Marie.");
    const service = getServices(settings, await getSiteContent()).find((s) => s.id === booking.service)!;
    const cancelled = booking.status === "cancelled",
      changed = booking.revision > 0;
    const meeting = await syncMeeting(booking, secrets);
    if (meeting) await database().prepare("UPDATE bookings SET event_id=?,meeting_url=? WHERE id=? AND revision=?").bind(meeting.id, meeting.url, id, booking.revision).run();
    const mode = consultationMode(booking.service);
    const details = mode.video ? `Votre consultation se déroule en visio. Lien de connexion : ${meeting?.url || booking.meetingUrl || ""}` : `${mode.detail} Numéro à appeler : ${booking.customer.phone}.`;
    const subject = cancelled
      ? "Annulation de votre rendez-vous"
      : changed
        ? "Votre rendez-vous a été modifié"
        : "Confirmation de votre rendez-vous";
    const lines = [
      `Bonjour ${booking.customer.firstName},`,
      cancelled
        ? "Votre rendez-vous avec Marie Geuns a été annulé."
        : `${service.name} avec Marie Geuns`,
      `${formatDate(booking.start, booking.customer.timezone)} à ${formatTime(booking.start, booking.customer.timezone)} (${booking.customer.timezone}).`,
      cancelled
        ? booking.payment === "refund_due"
          ? "Marie vous contactera au sujet du remboursement."
          : ""
        : `Durée de la consultation : ${service.durationLabel}.\n${details} Prévoyez un endroit calme pendant la séance.`,
      `Montant de la consultation : ${(booking.amount / 100).toLocaleString("fr-FR")} €.`,
      booking.payment === "paid" ? "Paiement reçu." : booking.status === "manual" ? "Règlement à convenir avec Marie." : "",
      `Pour toute question : ${settings.email}`,
      "À bientôt,\nMarie Geuns",
    ];
    if (!booking.clientSent) {
      await sendEmail(
        booking.customer.email,
        subject,
        lines.join("\n"),
        `${id}-${booking.revision}-client`,
      );
      await database()
        .prepare("UPDATE bookings SET client_sent=1 WHERE id=? AND revision=?")
        .bind(id, booking.revision)
        .run();
    }
    if (!booking.adminSent) {
      await sendEmail(
        settings.email,
        cancelled
          ? "Rendez-vous annulé"
          : changed
            ? "Rendez-vous déplacé"
            : "Nouveau rendez-vous",
        `${booking.customer.firstName} ${booking.customer.lastName}\n${booking.customer.email}\nDate de naissance : ${formatBirthDate(booking.customer.birthDate)}\nTéléphone : ${booking.customer.phone}\n${service.name} — ${durationText((booking.end - booking.start) / 60000)}\n${formatDate(booking.start)} à ${formatTime(booking.start)} (Paris).\nMontant : ${(booking.amount / 100).toLocaleString("fr-FR")} € — ${booking.payment === "paid" ? "Payé" : "Voir le statut dans votre espace"}\nAdresse de facturation : ${booking.customer.address}, ${booking.customer.postalCode} ${booking.customer.city}, ${booking.customer.country}\nMotif : ${booking.customer.reason}\n${cancelled ? "Rendez-vous annulé." : details}\nRetrouvez ce rendez-vous dans votre espace d’administration.`,
        `${id}-${booking.revision}-admin`,
      );
      await database()
        .prepare("UPDATE bookings SET admin_sent=1 WHERE id=? AND revision=?")
        .bind(id, booking.revision)
        .run();
    }
    await database()
      .prepare("UPDATE bookings SET delivery_error=NULL WHERE id=?")
      .bind(id)
      .run();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Envoi à réessayer.";
    await database()
      .prepare("UPDATE bookings SET delivery_error=? WHERE id=?")
      .bind(message, id)
      .run();
    throw new HttpError(503, message);
  }
}
