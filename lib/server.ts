import { isValidBirthDate } from "./birth-date";
import { validImagePath } from "./site-content";
import { headers } from "next/headers";
import { getAuth } from "./auth";
import { database } from "./database";
export { database } from "./database";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SERVICES,
  getServices,
  getSlots,
  slotParts,
  localDay,
  type Booking,
  type Settings,
  type Customer,
  type Post,
} from "./model";
import { STARTER_POSTS } from "./articles";
import { z } from "zod";
export const secrets = process.env as Record<string, string>;
export async function previewBookingAllowed() {
  return secrets.APP_TEST_MODE === "true" && secrets.VERCEL_ENV !== "production" && await adminAllowed();
}
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function adminAllowed() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return false;
  return (secrets.ADMIN_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).includes(session.user.email.toLowerCase());
}
export async function requireAdmin() {
  if (!(await adminAllowed()))
    throw new HttpError(
      403,
      "Cet espace est réservé à Marie et à ses administrateurs.",
    );
}
export function sameOrigin(request: Request) {
  let valid = false;
  try {
    const origin = new URL(request.headers.get("origin") || "");
    // Next normalizes the local request URL; Host preserves the browser's target.
    valid = origin.host === (request.headers.get("host") || new URL(request.url).host)
      && origin.protocol === new URL(request.url).protocol;
  } catch { /* Missing or malformed Origin is rejected. */ }
  if (!valid)
    throw new HttpError(403, "Origine de la requête non autorisée.");
}
export async function jsonBody(request: Request) {
  const text = await request.text();
  if (text.length > 80_000) throw new HttpError(413, "Contenu trop long.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Données invalides.");
  }
}
export async function getSettings(): Promise<Settings> {
  const row = await database()
    .prepare("SELECT value FROM settings WHERE id = 'general'")
    .first<{ value: string }>();
  const saved = row ? JSON.parse(row.value) : {};
  return { ...structuredClone(DEFAULT_SETTINGS), ...saved, services: { ...structuredClone(DEFAULT_SERVICES), ...saved.services } };
}
export function integrations(settings: Settings) {
  const payment = Boolean(secrets.BRED_SITE_ID && secrets.BRED_KEY);
  const email = Boolean(
    secrets.RESEND_API_KEY && secrets.EMAIL_FROM && settings.email,
  );
  const meeting = Boolean(secrets.GOOGLE_CLIENT_ID && secrets.GOOGLE_CLIENT_SECRET && secrets.GOOGLE_REFRESH_TOKEN);
  const videoReady = meeting || !["premiere", "naturopathie"].some((id) => settings.services[id as keyof typeof settings.services]?.enabled);
  const live =
    videoReady &&
    payment &&
    email &&
    secrets.BRED_MODE === "PRODUCTION" &&
    secrets.PUBLIC_CALLBACK_READY === "true";
  return { payment, email, meeting, live, mode: secrets.BRED_MODE || "TEST" };
}
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .refine(
    (v) => Number(v.slice(3)) % 15 === 0,
    "Choisir un horaire par quart d’heure.",
  );
const windows = z
  .array(
    z
      .object({ start: time, end: time })
      .refine(
        (v) => v.start < v.end,
        "L’heure de fin doit suivre l’heure de début.",
      ),
  )
  .max(8)
  .refine((items) => {
    const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start));
    return sorted.every((item, i) => i === 0 || sorted[i - 1].end <= item.start);
  }, "Les plages horaires ne doivent pas se chevaucher.");
const serviceOptions = z.object({
  price: z.number().finite().min(1).max(10000).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001),
  duration: z.number().int().min(15).max(240).multipleOf(15),
  enabled: z.boolean(),
});
export const settingsSchema = z.object({
  email: z.union([z.literal(""), z.string().email()]),
  bookingEnabled: z.boolean(),
  services: z.object({ premiere: serviceOptions, naturopathie: serviceOptions, energetique: serviceOptions }).default(DEFAULT_SERVICES),
  leadHours: z.number().int().min(0).max(720).default(1),
  horizonDays: z.number().int().min(1).max(365).default(180),
  weekly: z.record(z.string().regex(/^[0-6]$/), windows),
  exceptions: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), windows),
});
export const customerSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  birthDate: z.string().refine((value) => isValidBirthDate(value), "Indiquez une date de naissance valide, qui ne soit pas dans le futur."),
  email: z.string().trim().email().max(254),
  phone: z.union([z.literal(""), z.string().trim().min(8).max(35).regex(/^\+?[0-9 ()+.-]+$/).refine((value) => value.replace(/\D/g, "").length >= 8 && value.replace(/\D/g, "").length <= 15, "Indiquez un numéro de téléphone valide avec son indicatif.")]).default(""),
  address: z.string().trim().min(3).max(250),
  postalCode: z.string().trim().min(1).max(20),
  city: z.string().trim().min(1).max(100),
  country: z.string().trim().min(2).max(100),
  reason: z.string().trim().min(2).max(2000),
  timezone: z
    .string()
    .max(80)
    .refine((v) => {
      try {
        new Intl.DateTimeFormat("fr", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }),
  consent: z.literal(true),
});
export const bookingSchema = z.object({
  service: z.enum(["premiere", "naturopathie", "energetique"]),
  start: z.number().int().positive(),
  customer: customerSchema,
  website: z.string().max(0).optional(),
  expectedAmount: z.number().int().positive().optional(),
  expectedDuration: z.number().int().positive().optional(),
}).refine((data) => data.service !== "energetique" || Boolean(data.customer.phone), { message: "Le téléphone est nécessaire pour les appels avant et après le soin énergétique.", path: ["customer", "phone"] });
export function mapBooking(r: Record<string, unknown>): Booking {
  return {
    id: r.id as string,
    service: r.service as Booking["service"],
    start: r.start as number,
    end: r.end as number,
    customer: JSON.parse(r.customer as string),
    status: r.status as string,
    payment: r.payment as string,
    amount: r.amount as number,
    transaction: r.transaction as string,
    transactionDate: r.transaction_date as string,
    holdUntil: r.hold_until as number,
    meetingUrl: r.meeting_url as string | null,
    eventId: r.event_id as string | null,
    clientSent: r.client_sent as number,
    adminSent: r.admin_sent as number,
    revision: r.revision as number,
    deliveryError: r.delivery_error as string | null,
    created: r.created as number,
  };
}
export async function getBooking(id: string) {
  const r = await database()
    .prepare("SELECT * FROM bookings WHERE id = ?")
    .bind(id)
    .first();
  if (!r) throw new HttpError(404, "Rendez-vous introuvable.");
  return mapBooking(r);
}
export async function expireHolds() {
  const db = database(),
    now = Date.now();
  await db.batch([
    db
      .prepare(
        "DELETE FROM slot_locks WHERE booking_id IN (SELECT id FROM bookings WHERE status = 'pending' AND hold_until < ?)",
      )
      .bind(now),
    db
      .prepare(
        "UPDATE bookings SET status = 'expired' WHERE status = 'pending' AND hold_until < ?",
      )
      .bind(now),
  ]);
}
export async function busyTimes(exclude = "") {
  const r = await database()
    .prepare(
      "SELECT start, end FROM bookings WHERE id != ? AND (status IN ('confirmed','manual') OR (status = 'pending' AND hold_until > ?))",
    )
    .bind(exclude, Date.now())
    .all<{ start: number; end: number }>();
  return r.results;
}
export async function availableSlots(
  date: string,
  serviceId: string,
  exclude = "",
  duration?: number,
) {
  const settings = await getSettings();
  const service = getServices(settings).find((s) => s.id === serviceId);
  if (
    !service ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date))
  )
    throw new HttpError(400, "Date ou consultation invalide.");
  if ((!service.enabled && !exclude) || date > localDay(Date.now() + settings.horizonDays * 86400000)) return [];
  return getSlots(
    date,
    duration ?? service.duration,
    settings,
    await busyTimes(exclude),
  );
}
export async function monthAvailability(month: string, serviceId: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400, "Mois invalide.");
  const settings = await getSettings(), service = getServices(settings).find((s) => s.id === serviceId);
  if (!service) throw new HttpError(400, "Consultation invalide.");
  const busy = await busyTimes(), now = Date.now();
  const count = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  return Object.fromEntries(Array.from({ length: count }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, "0")}`;
    return [day, service.enabled && day <= localDay(now + settings.horizonDays * 86400000)
      ? getSlots(day, service.duration, settings, busy, now) : []];
  }));
}
export async function rateLimit(request: Request) {
  const db = database(),
    ip = request.headers.get("x-vercel-forwarded-for") || "local",
    window = Math.floor(Date.now() / 3_600_000);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(ip + window),
  );
  const key = Array.from(new Uint8Array(hash))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
  const r = await db
    .prepare(
      "INSERT INTO rate_limits (key, count, expires) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = rate_limits.count + 1 RETURNING count",
    )
    .bind(key, Date.now() + 3600000)
    .first<{ count: number }>();
  if (r && r.count > 10)
    throw new HttpError(
      429,
      "Trop de tentatives. Veuillez réessayer dans une heure.",
    );
  await db
    .prepare("DELETE FROM rate_limits WHERE expires < ?")
    .bind(Date.now())
    .run();
}
export async function createBooking(
  data: z.infer<typeof bookingSchema>,
  manual = false,
) {
  const settings = await getSettings(),
    configured = integrations(settings);
  const testCheckout =
    secrets.BRED_MODE === "TEST" &&
    configured.payment &&
    configured.email &&
    (data.service === "energetique" || configured.meeting) &&
    (await adminAllowed());
  if (!manual && !(settings.bookingEnabled && configured.live) && !testCheckout)
    throw new HttpError(
      503,
      "Les réservations en ligne ouvriront prochainement.",
    );
  await expireHolds();
  const service = getServices(settings).find((s) => s.id === data.service)!;
  if (!service.enabled) throw new HttpError(409, "Cette consultation n’est plus proposée à la réservation.");
  if (!manual && (data.expectedAmount === undefined || data.expectedDuration === undefined))
    throw new HttpError(400, "Rechargez la page pour vérifier le tarif de la consultation.");
  if ((data.expectedAmount !== undefined && data.expectedAmount !== Math.round(service.price * 100)) ||
      (data.expectedDuration !== undefined && data.expectedDuration !== service.duration))
    throw new HttpError(409, "Le tarif ou la durée a changé. Rechargez la page avant de réserver.");
  if (
    localDay(data.start) > localDay(Date.now() + settings.horizonDays * 86400000) ||
    !getSlots(localDay(data.start), service.duration, settings, await busyTimes()).includes(data.start)
  )
    throw new HttpError(
      409,
      "Ce créneau n’est plus disponible. Merci d’en choisir un autre.",
    );
  const id = crypto.randomUUID(),
    end = data.start + service.duration * 60000,
    now = Date.now();
  const transactionDate = new Date(now)
    .toISOString()
    .replace(/[-:T]/g, "")
    .slice(0, 14);
  const db = database();
  const counter = await db
    .prepare(
      "INSERT INTO settings(id,value) VALUES (?, '1') ON CONFLICT(id) DO UPDATE SET value=(CAST(settings.value AS BIGINT)+1)::text RETURNING value",
    )
    .bind("payment-counter-" + transactionDate.slice(0, 8))
    .first<{ value: string }>();
  const transaction = String(counter?.value || "").padStart(6, "0");
  if (transaction.length !== 6)
    throw new HttpError(503, "La réservation est temporairement indisponible.");
  try {
    await db.batch([
      db
        .prepare(
          'INSERT INTO bookings (id,service,start,end,customer,status,payment,amount,"transaction",transaction_date,hold_until,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        )
        .bind(
          id,
          data.service,
          data.start,
          end,
          JSON.stringify(data.customer),
          manual ? "manual" : "pending",
          manual ? "unpaid" : "pending",
          Math.round(service.price * 100),
          transaction,
          transactionDate,
          now + 20 * 60000,
          now,
        ),
      ...slotParts(data.start, end).map((t) =>
        db
          .prepare("INSERT INTO slot_locks (start,booking_id) VALUES (?,?)")
          .bind(t, id),
      ),
    ]);
  } catch (error) {
    if (error instanceof Error && (error as Error & {code?: string}).code === "23505")
      throw new HttpError(
        409,
        "Ce créneau vient d’être réservé. Choisissez-en un autre.",
      );
    throw error;
  }
  return getBooking(id);
}
export const postSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(3).max(180),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(200),
  category: z.string().trim().min(1).max(80),
  excerpt: z.string().trim().min(1).max(400),
  body: z.string().trim().min(10).max(50000),
  image: z.string().refine((value) => ["ocean", "whale", "marie"].includes(value) || validImagePath(value)),
  published: z.number().int().min(0).max(1),
});
export async function listPosts(admin = false): Promise<Post[]> {
  const rows = (
    await database()
      .prepare("SELECT * FROM posts ORDER BY updated DESC")
      .all<Post>()
  ).results;
  const all = [
    ...rows,
    ...STARTER_POSTS.filter((p) => !rows.some((r) => r.id === p.id)),
  ];
  return admin ? all : all.filter((p) => p.published === 1);
}
export async function savePost(post: z.infer<typeof postSchema>) {
  await database()
    .prepare(
      "INSERT INTO posts (id,title,slug,category,excerpt,body,image,published,updated) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,slug=excluded.slug,category=excluded.category,excerpt=excluded.excerpt,body=excluded.body,image=excluded.image,published=excluded.published,updated=excluded.updated",
    )
    .bind(
      post.id,
      post.title,
      post.slug,
      post.category,
      post.excerpt,
      post.body,
      post.image,
      post.published,
      Date.now(),
    )
    .run();
}
