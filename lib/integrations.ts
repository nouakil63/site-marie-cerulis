import {
  database,
  secrets,
  getSettings,
  getBooking,
  HttpError,
} from "./server";
import { SERVICES, formatDate, formatTime, durationText, type Booking } from "./model";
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
async function googleToken() {
  if (!secrets.GOOGLE_REFRESH_TOKEN)
    throw new Error("La visioconférence reste à connecter.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: secrets.GOOGLE_CLIENT_ID,
      client_secret: secrets.GOOGLE_CLIENT_SECRET,
      refresh_token: secrets.GOOGLE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  const data = (await r.json()) as { access_token?: string };
  if (!r.ok || !data.access_token)
    throw new Error("Connexion Google à vérifier.");
  return data.access_token;
}
async function syncMeeting(booking: Booking) {
  const token = await googleToken();
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(secrets.GOOGLE_CALENDAR_ID || "primary")}/events`;
  const id = booking.id.replaceAll("-", "");
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
  if (booking.status === "cancelled") {
    const r = await fetch(`${base}/${id}?sendUpdates=none`, {
      method: "DELETE",
      headers,
    });
    if (!r.ok && r.status !== 404 && r.status !== 410)
      throw new Error("Annulation de la visioconférence à réessayer.");
    return "";
  }
  let r = await fetch(`${base}/${id}`, { headers });
  const dates = {
    start: {
      dateTime: new Date(booking.start).toISOString(),
      timeZone: "Europe/Paris",
    },
    end: {
      dateTime: new Date(booking.end).toISOString(),
      timeZone: "Europe/Paris",
    },
  };
  if (r.status === 404)
    r = await fetch(`${base}?conferenceDataVersion=1&sendUpdates=none`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id,
        summary: `Consultation avec Marie Cerulis`,
        ...dates,
        conferenceData: {
          createRequest: {
            requestId: id,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      }),
    });
  else if (r.ok)
    r = await fetch(`${base}/${id}?conferenceDataVersion=1&sendUpdates=none`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(dates),
    });
  if (r.status === 409) r = await fetch(`${base}/${id}`, { headers });
  if (!r.ok) throw new Error("Création du lien Google Meet à réessayer.");
  const event = (await r.json()) as {
    hangoutLink?: string;
    conferenceData?: {
      entryPoints?: { entryPointType: string; uri: string }[];
    };
  };
  const url =
    event.hangoutLink ||
    event.conferenceData?.entryPoints?.find((x) => x.entryPointType === "video")
      ?.uri;
  if (!url)
    throw new Error(
      "Google prépare le lien de visioconférence. Réessayer dans un instant.",
    );
  await database()
    .prepare("UPDATE bookings SET event_id=?,meeting_url=? WHERE id=?")
    .bind(id, url, booking.id)
    .run();
  return url;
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
      html: `<div style="font-family:Arial;max-width:600px;color:#153f46;line-height:1.7"><h1 style="font-size:25px">Marie Cerulis</h1>${text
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
    const url = await syncMeeting(booking),
      service = SERVICES.find((s) => s.id === booking.service)!;
    const cancelled = booking.status === "cancelled",
      changed = booking.revision > 0;
    const subject = cancelled
      ? "Annulation de votre rendez-vous"
      : changed
        ? "Votre rendez-vous a été modifié"
        : "Confirmation de votre rendez-vous";
    const lines = [
      `Bonjour ${booking.customer.firstName},`,
      cancelled
        ? "Votre rendez-vous avec Marie Cerulis a été annulé."
        : `${service.name} avec Marie Cerulis`,
      `${formatDate(booking.start, booking.customer.timezone)} à ${formatTime(booking.start, booking.customer.timezone)} (${booking.customer.timezone}).`,
      cancelled
        ? booking.payment === "refund_due"
          ? "Marie vous contactera au sujet du remboursement."
          : ""
        : `Durée : ${durationText((booking.end - booking.start) / 60000)}.\nLien de visioconférence : ${url}`,
      `Montant de la consultation : ${(booking.amount / 100).toLocaleString("fr-FR")} €.`,
      booking.payment === "paid" ? "Paiement reçu." : booking.status === "manual" ? "Règlement à convenir avec Marie." : "",
      `Pour toute question : ${settings.email}`,
      "À bientôt,\nMarie Cerulis",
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
        `${booking.customer.firstName} ${booking.customer.lastName}\n${booking.customer.email}\n${service.name} — ${durationText((booking.end - booking.start) / 60000)}\n${formatDate(booking.start)} à ${formatTime(booking.start)} (Paris).\nMontant : ${(booking.amount / 100).toLocaleString("fr-FR")} € — ${booking.payment === "paid" ? "Payé" : "Voir le statut dans votre espace"}\nAdresse de facturation : ${booking.customer.address}, ${booking.customer.postalCode} ${booking.customer.city}, ${booking.customer.country}\nMotif : ${booking.customer.reason}\nVisioconférence : ${url || "Rendez-vous annulé"}\nRetrouvez ce rendez-vous dans votre espace d’administration.`,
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
