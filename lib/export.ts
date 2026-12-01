import { formatBirthDate } from "./birth-date";
import { SERVICES, formatDate, formatTime, durationText, type Booking } from "./model";

// CSV is opened in spreadsheets: neutralize formula-like customer input.
export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r\n]/.test(text)) text = "'" + text;
  return `"${text.replaceAll('"', '""')}"`;
}
export function bookingsCsv(bookings: Booking[]) {
  const rows: unknown[][] = [["Référence", "Date (Paris)", "Heure (Paris)", "Durée", "Consultation", "Prénom", "Nom", "Date de naissance", "E-mail", "Téléphone", "Adresse", "Code postal", "Ville", "Pays", "Motif", "Montant EUR", "Statut", "Paiement"]];
  for (const b of bookings) rows.push([b.id, formatDate(b.start), formatTime(b.start), durationText((b.end - b.start) / 60000), SERVICES.find((s) => s.id === b.service)?.name, b.customer.firstName, b.customer.lastName, b.customer.birthDate ? formatBirthDate(b.customer.birthDate) : "", b.customer.email, b.customer.phone, b.customer.address, b.customer.postalCode, b.customer.city, b.customer.country, b.customer.reason, (b.amount / 100).toFixed(2).replace(".", ","), b.status, b.payment]);
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
}
