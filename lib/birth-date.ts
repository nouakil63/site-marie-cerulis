// Birth dates are calendar dates, never timestamps shifted by a visitor’s timezone.
export function birthDateToday(now = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Paris" }).format(now);
}
export function isValidBirthDate(value: string, today = birthDateToday()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-") || value > today) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}
export function formatBirthDate(value?: string) {
  return value && isValidBirthDate(value) ? value.split("-").reverse().join("/") : "Non renseignée";
}
