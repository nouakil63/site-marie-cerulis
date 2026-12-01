import type { SiteContent } from "./site-content";
export const SERVICES = [
  {
    id: "premiere",
    name: "Première consultation",
    subtitle: "Faire connaissance, prendre le temps",
    price: 95,
    duration: 120,
    durationLabel: "1 h 30 à 2 h",
    description:
      "Un temps d’échange pour explorer votre quotidien, vos habitudes et vos attentes, puis dessiner ensemble un accompagnement qui vous ressemble.",
  },
  {
    id: "naturopathie",
    name: "Suivi naturopathique",
    subtitle: "Avancer à votre rythme",
    price: 65,
    duration: 120,
    durationLabel: "1 h 15",
    description:
      "Un rendez-vous pour faire le point sur ce qui a évolué, ajuster les pistes explorées et trouver votre propre équilibre au quotidien.",
  },
  {
    id: "energetique",
    name: "Suivi énergétique",
    subtitle: "S’accorder un espace de présence",
    price: 65,
    duration: 120,
    durationLabel: "2 h",
    description:
      "Une parenthèse d’écoute et de présence pour vous reconnecter à vos ressentis, dans le respect de vos besoins et de votre sensibilité.",
  },
] as const;
export type ServiceId = (typeof SERVICES)[number]["id"];
export type ServiceOptions = { price: number; duration: number; enabled: boolean };
export const DEFAULT_SERVICES: Record<ServiceId, ServiceOptions> = {
  premiere: { price: 95, duration: 120, enabled: true },
  naturopathie: { price: 65, duration: 120, enabled: true },
  energetique: { price: 65, duration: 120, enabled: true },
};
export function durationText(minutes: number) {
  const hours = Math.floor(minutes / 60), remainder = minutes % 60;
  return hours ? `${hours} h${remainder ? ` ${String(remainder).padStart(2, "0")}` : ""}` : `${minutes} min`;
}
export function getServices(settings: Pick<Settings, "services">, content?: SiteContent) {
  return SERVICES.map((service) => {
    const options = settings.services?.[service.id] ?? DEFAULT_SERVICES[service.id];
    const copy = content?.[`service-${service.id}`]?.values;
    return { ...service, ...(copy ? { name: copy.name, subtitle: copy.subtitle, description: copy.description } : {}), ...options, durationLabel: copy?.durationLabel || service.durationLabel };
  });
}
export type Service = ReturnType<typeof getServices>[number];
export type Window = { start: string; end: string };
export type Settings = {
  email: string;
  bookingEnabled: boolean;
  services: Record<ServiceId, ServiceOptions>;
  leadHours: number;
  horizonDays: number;
  weekly: Record<string, Window[]>;
  exceptions: Record<string, Window[]>;
};
export const DEFAULT_DAY_WINDOWS: Window[] = [
  { start: "09:30", end: "11:30" },
  { start: "11:30", end: "13:30" },
  { start: "14:30", end: "16:30" },
  { start: "16:30", end: "18:30" },
];
// Public start times are fixed two-hour blocks, independent of the displayed duration.
export const SLOT_INTERVAL_MINUTES = 120;
export const DEFAULT_SETTINGS: Settings = {
  email: "",
  bookingEnabled: false,
  services: DEFAULT_SERVICES,
  leadHours: 1,
  horizonDays: 180,
  weekly: {
    "1": structuredClone(DEFAULT_DAY_WINDOWS),
    "2": structuredClone(DEFAULT_DAY_WINDOWS),
    "4": structuredClone(DEFAULT_DAY_WINDOWS),
    "5": structuredClone(DEFAULT_DAY_WINDOWS),
  },
  exceptions: {},
};
export function weeklySummary(settings: Pick<Settings, "weekly">) {
  const days = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const groups = new Map<string, { days: string[]; windows: Window[] }>();
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const windows = settings.weekly[String(day)] ?? [];
    if (!windows.length) continue;
    const key = JSON.stringify(windows);
    const group = groups.get(key) ?? { days: [], windows };
    group.days.push(days[day]);
    groups.set(key, group);
  }
  const list = new Intl.ListFormat("fr-FR", { style: "long", type: "conjunction" });
  const time = (value: string) => {
    const [hours, minutes] = value.split(":");
    return `${Number(hours)} h${minutes === "00" ? "" : ` ${minutes}`}`;
  };
  return [...groups.values()].map(({ days: names, windows }) =>
    `${list.format(names)}, ${windows.map((window) => `de ${time(window.start)} à ${time(window.end)}`).join(" et ")}`,
  ).join(" ; ") || "Les disponibilités sont indiquées dans le calendrier";
}
export type Customer = {
  firstName: string;
  lastName: string;
  email: string;
  birthDate?: string;
  phone: string;
  address: string;
  postalCode: string;
  city: string;
  country: string;
  reason: string;
  timezone: string;
  consent: boolean;
};
export type Booking = {
  id: string;
  service: ServiceId;
  start: number;
  end: number;
  customer: Customer;
  status: string;
  payment: string;
  amount: number;
  transaction: string;
  transactionDate: string;
  holdUntil: number;
  meetingUrl: string | null;
  eventId: string | null;
  clientSent: number;
  adminSent: number;
  revision: number;
  deliveryError: string | null;
  created: number;
};
export type Post = {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  body: string;
  image: string;
  published: number;
  updated: number;
};
export const TIMEZONE = "Europe/Paris";
export const formatDate = (stamp: number, timezone = TIMEZONE) =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "full",
    timeZone: timezone,
  }).format(stamp);
export const formatTime = (stamp: number, timezone = TIMEZONE) =>
  new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  }).format(stamp);
export const localDay = (stamp: number, timezone = TIMEZONE) =>
  new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: timezone,
  }).format(stamp);
export function parisTime(date: string, time: string) {
  const nominal = Date.parse(`${date}T${time}:00Z`);
  const offset = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    timeZoneName: "longOffset",
  })
    .formatToParts(nominal)
    .find((p) => p.type === "timeZoneName")!.value;
  return Date.parse(`${date}T${time}:00${offset.replace("GMT", "") || "Z"}`);
}
export function slotParts(start: number, end: number) {
  const parts = [];
  for (let t = start; t < end; t += 15 * 60_000) parts.push(t);
  return parts;
}
export function getSlots(
  date: string,
  duration: number,
  settings: Settings,
  busy: { start: number; end: number }[],
  now = Date.now(),
) {
  const day = String(new Date(`${date}T12:00:00Z`).getUTCDay());
  const windows = settings.exceptions[date] ?? settings.weekly[day] ?? [];
  const slots = new Set<number>();
  for (const w of windows) {
    const end = parisTime(date, w.end);
    for (
      let start = parisTime(date, w.start);
      start + duration * 60_000 <= end;
      start += SLOT_INTERVAL_MINUTES * 60_000
    ) {
      if (start < now + (settings.leadHours ?? 1) * 60 * 60_000) continue;
      if (
        !busy.some((b) => start < b.end && start + duration * 60_000 > b.start)
      )
        slots.add(start);
    }
  }
  return [...slots].sort((a, b) => a - b);
}

export function consultationMode(service: ServiceId) {
  return service === "energetique"
    ? { video: false, label: "Soin à distance", detail: "Marie vous appelle avant de commencer le soin, puis après pour vous prévenir qu’il est terminé." }
    : { video: true, label: "En visio", detail: "Votre consultation se déroule en visioconférence. Le lien de connexion est envoyé avec votre confirmation." };
}
