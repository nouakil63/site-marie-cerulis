"use client";
import Link from "next/link";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  CalendarDays,
  BookOpen,
  Settings as SettingsIcon,
  Waves,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  Clock,
  Phone,
  Video,
  ExternalLink,
  List,
  CalendarRange,
  Mail,
  ShieldCheck,
  Banknote,
  Download,
} from "lucide-react";
import {
  SERVICES,
  DEFAULT_SETTINGS,
  getServices,
  durationText,
  localDay,
  parisTime,
  formatTime,
  formatDate,
  consultationMode,
  DEFAULT_DAY_WINDOWS,
  getSlots,
  type ServiceId,
  type Settings,
  type Booking,
  type Post,
} from "@/lib/model";
import { authClient } from "@/lib/auth-client";
import ServiceSettings from "@/components/ServiceSettings";
import ExceptionForm from "@/components/ExceptionForm";
import CustomerEditor from "@/components/CustomerEditor";
import { birthDateToday, formatBirthDate } from "@/lib/birth-date";
import { PhotoPicker } from "@/components/SiteEditor";
import { postImage, type SiteContent } from "@/lib/site-content";
const days = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];
type Data = {
  settings: Settings;
  content: SiteContent;
  bookings: Booking[];
  posts: Post[];
  integrations: {
    payment: boolean;
    email: boolean;
    meeting: boolean;
    live: boolean;
    mode: string;
  };
};
const statusLabel: Record<string, string> = {
  confirmed: "Confirmé",
  manual: "Réservé par Marie",
  pending: "Paiement en cours",
  cancelled: "Annulé",
  expired: "Expiré",
  payment_review: "Paiement à vérifier",
};
const paymentLabel: Record<string, string> = {
  paid: "Payé",
  unpaid: "À régler",
  pending: "En cours",
  failed: "Non réglé",
  refund_due: "À rembourser",
  refunded: "Remboursement enregistré",
};
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="modal" onCancel={close}>
      <div className="modal-heading">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Fermer" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export default function Admin() {
  const articleOpened = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  const [uploadingPost, setUploadingPost] = useState(false);
  const [data, setData] = useState<Data | null>(null),
    [settings, setSettings] = useState<Settings>(
      structuredClone(DEFAULT_SETTINGS),
    ),
    [tab, setTab] = useState("calendar"),
    [view, setView] = useState("week"),
    [week, setWeek] = useState(new Date()),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false),
    [edit, setEdit] = useState<Booking | null>(null),
    [manualService, setManualService] = useState<ServiceId>("premiere"),
    [newBooking, setNewBooking] = useState<{date: string; time: string} | null>(null),
    [exception, setException] = useState<string | null>(null),
    [post, setPost] = useState<Post | null>(null),
    [preview, setPreview] = useState(false),
    [search, setSearch] = useState(""),
    [statusFilter, setStatusFilter] = useState("all");
  const services = getServices(settings, data?.content);
  function openBooking(date = localDay(Date.now() + 86400000), time = "09:30") { setNewBooking({date, time}); }
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/data");
    const result = (await r.json()) as Data & { error?: string };
    if (!r.ok) throw new Error(result.error);
    setData(result);
    setNow(Date.now());
    setSettings(result.settings);
    const params = new URLSearchParams(location.search);
    const requestedTab = params.get("tab");
    if (requestedTab && ["calendar","reservations","availability","tariffs","blog","settings"].includes(requestedTab)) setTab(requestedTab);
    const id = params.get("article");
    if (!id || articleOpened.current) return;
    articleOpened.current = true;
    const article = result.posts.find((p) => p.id === id);
    if (article) { setTab("blog"); setPost(article); setPreview(false); }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load).catch((e) => setError(e.message));
  }, [load]);
  async function mutate(url: string, body: unknown, method = "POST") {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await r.json()) as { error?: string };
      if (!r.ok) throw new Error(result.error);
      await load();
      setMessage("Les modifications ont été enregistrées.");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Une erreur est survenue.");
      return false;
    } finally {
      setSaving(false);
    }
  }
  const monday = new Date(week);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  monday.setHours(12, 0, 0, 0);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return localDay(d.getTime());
  });
  const active = (data?.bookings || []).filter((b) =>
    ["confirmed", "manual", "pending"].includes(b.status),
  );
  const windows = weekDays.flatMap(
    (date) =>
      settings.exceptions[date] ??
      settings.weekly[String(new Date(date + "T12:00Z").getUTCDay())] ??
      [],
  );
  const startHour = Math.min(
    8,
    ...windows.map((w) => Number(w.start.slice(0, 2))),
    ...active
      .filter((b) => weekDays.includes(localDay(b.start)))
      .map((b) => Number(formatTime(b.start).slice(0, 2))),
  );
  const endHour = Math.min(
    24,
    Math.max(
      20,
      ...windows.map((w) =>
        Math.ceil(
          (Number(w.end.slice(0, 2)) * 60 + Number(w.end.slice(3))) / 60,
        ),
      ),
      ...active
        .filter((b) => weekDays.includes(localDay(b.start)))
        .map((b) =>
          Math.ceil(
            (Number(formatTime(b.end).slice(0, 2)) * 60 +
              Number(formatTime(b.end).slice(3))) /
              60,
          ),
        ),
    ),
  );
  const future = active.filter((b) => b.start > now),
    pendingDelivery = (data?.bookings || []).filter(
      (b) =>
        ["confirmed", "manual", "cancelled"].includes(b.status) &&
        (!b.clientSent || !b.adminSent),
    );
  const filtered = (data?.bookings || []).filter((b) =>
    (statusFilter === "all" || b.status === statusFilter) && `${b.customer.firstName} ${b.customer.lastName} ${b.customer.email}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const dateRange = `${new Date(weekDays[0] + "T12:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} – ${new Date(weekDays[6] + "T12:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;
  function navigateWeek(n: number) {
    const d = new Date(week);
    d.setDate(d.getDate() + n * 7);
    setWeek(d);
  }
  async function saveSettings(next: Settings = settings) {
    return mutate("/api/admin/settings", next);
  }
  function updateWeeklyWindow(day: number, index: number, side: "start" | "end", time: string) {
    setSettings((current) => ({ ...current, weekly: { ...current.weekly, [day]: current.weekly[String(day)].map((window, i) => i === index ? { ...window, [side]: time } : window) } }));
  }
  return (
    <div className="admin">
      <aside className="admin-sidebar">
        <Link className="brand" href="/">
          <Waves />
          <span>
            Marie Geuns<small>Votre espace</small>
          </span>
        </Link>
        <div className="sidebar-nav">
          {[
            ["calendar", "Mon calendrier", CalendarDays],
            ["reservations", "Réservations", List],
            ["availability", "Disponibilités", Clock],
            ["tariffs", "Consultations & tarifs", Banknote],
            ["blog", "Le journal", BookOpen],
            ["settings", "Réglages", SettingsIcon],
          ].map(([id, label, Icon]) => {
            const I = Icon as typeof CalendarDays;
            return (
              <button
                key={id as string}
                className={tab === id ? "active" : ""}
                onClick={() => {
                  setTab(id as string);
                  setError("");
                  setMessage("");
                }}
              >
                <I size={19} />
                {label as string}
              </button>
            );
          })}
        </div>
        <Link className="sidebar-site" href="/?edit=1"><ExternalLink size={17} />Modifier le site</Link>
        <Link className="sidebar-site" href="/" target="_blank" rel="noreferrer">
          <ExternalLink size={17} />
          Voir le site
        </Link>
        <Link
          className="sidebar-site"
          href="/"
          onClick={async (event) => { event.preventDefault(); await authClient.signOut(); window.location.assign("/"); }}
          target="_top"
        >
          Se déconnecter
        </Link>
      </aside>
      <main className="admin-main">
        <header className="admin-header">
          <div>
            <p>L’espace de Marie</p>
            <h1>
              {
                (
                  {
                    calendar: "Votre calendrier",
                    reservations: "Vos réservations",
                    availability: "Vos disponibilités",
                    tariffs: "Consultations & tarifs",
                    blog: "Votre journal",
                    settings: "Les réglages",
                  } as Record<string, string>
                )[tab]
              }
            </h1>
          </div>
          <span className="admin-avatar">M</span>
        </header>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {message && (
          <div className="success" role="status">
            <Check size={18} />
            {message}
          </div>
        )}
        {!data ? (
          <p>Chargement de votre espace…</p>
        ) : (
          <>
            {(tab === "calendar" || tab === "reservations") && (
              <div className="admin-stats">
                <div>
                  <span>Rendez-vous à venir</span>
                  <strong>{future.length}</strong>
                </div>
                <div>
                  <span>Confirmations à envoyer</span>
                  <strong>{pendingDelivery.length}</strong>
                </div>
                <div>
                  <span>Réservations en ligne</span>
                  <strong className="text-stat">
                    {settings.bookingEnabled && data.integrations.live
                      ? "Ouvertes"
                      : "En préparation"}
                  </strong>
                </div>
              </div>
            )}
            {tab === "calendar" && (
              <>
                <div className="calendar-toolbar">
                  <div className="week-controls">
                    <button
                      className="button ghost small"
                      onClick={() => setWeek(new Date())}
                    >
                      Aujourd’hui
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Semaine précédente"
                      onClick={() => navigateWeek(-1)}
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Semaine suivante"
                      onClick={() => navigateWeek(1)}
                    >
                      <ChevronRight />
                    </button>
                    <strong>{dateRange}</strong>
                  </div>
                  <div>
                    <button
                      className="button outline small"
                      onClick={() => setView(view === "week" ? "list" : "week")}
                    >
                      {view === "week" ? (
                        <List size={17} />
                      ) : (
                        <CalendarRange size={17} />
                      )}{" "}
                      {view === "week" ? "Liste" : "Semaine"}
                    </button>
                    <button
                      className="button small"
                      onClick={() => openBooking()}
                    >
                      <Plus size={17} />
                      Ajouter un rendez-vous
                    </button>
                  </div>
                </div>
                <p className="muted calendar-hint">
                  Heure de Paris. Cliquez sur un créneau pour ajouter un rendez-vous.
                  Déplacez vos rendez-vous par glisser-déposer, puis validez.
                  Les en-têtes des journées permettent d’ajuster les disponibilités.
                </p>
                {view === "week" ? (
                  <div className="week-scroll">
                    <div className="week-calendar">
                      <div className="week-head">
                        <span>Paris</span>
                        {weekDays.map((date) => (
                          <button
                            key={date}
                            onClick={() => setException(date)}
                            className={
                              date === localDay(now) ? "today" : ""
                            }
                          >
                            <span>
                              {new Date(date + "T12:00Z").toLocaleDateString(
                                "fr-FR",
                                { weekday: "short" },
                              )}
                            </span>
                            <strong>{Number(date.slice(-2))}</strong>
                          </button>
                        ))}
                      </div>
                      <div
                        className="week-body"
                        style={{ height: (endHour - startHour) * 72 }}
                      >
                        <div className="hours">
                          {Array.from(
                            { length: endHour - startHour },
                            (_, i) => (
                              <span style={{ top: i * 72 }} key={i}>
                                {String(startHour + i).padStart(2, "0")}:00
                              </span>
                            ),
                          )}
                        </div>
                        {weekDays.map((date) => {
                          const windows =
                            settings.exceptions[date] ??
                            settings.weekly[
                              String(new Date(date + "T12:00Z").getUTCDay())
                            ] ??
                            [];
                          return (
                            <div className="day-column" key={date}>
                              {windows.map((w, i) => {
                                const start =
                                    Number(w.start.slice(0, 2)) * 60 +
                                    Number(w.start.slice(3)),
                                  end =
                                    Number(w.end.slice(0, 2)) * 60 +
                                    Number(w.end.slice(3));
                                return (
                                  <div
                                    className="available-block"
                                    key={i}
                                    style={{
                                      top: Math.max(
                                        0,
                                        (start - startHour * 60) * 1.2,
                                      ),
                                      height: (end - start) * 1.2,
                                    }}
                                  />
                                );
                              })}
                              {getSlots(date, 120, { ...settings, leadHours: 0 }, [], 0).map((stamp) => {
                                  const time = formatTime(stamp);
                                  const [hour, minute] = time.split(":").map(Number);
                                  return (
                                    <button
                                      className="calendar-cell"
                                      style={{ position: "absolute", top: (hour * 60 + minute - startHour * 60) * 1.2, height: 144 }}
                                      key={time}
                                      aria-label={`Ajouter un rendez-vous le ${date} à ${time}`}
                                      onClick={() => openBooking(date, time)}
                                      onDragOver={(e) => e.preventDefault()}
                                      onDrop={(e) => {
                                        e.preventDefault();
                                        const b = active.find(
                                          (b) =>
                                            b.id ===
                                            e.dataTransfer.getData(
                                              "text/plain",
                                            ),
                                        );
                                        if (b)
                                          setEdit({
                                            ...b,
                                            start: parisTime(date, time),
                                            end: parisTime(date, time) + b.end - b.start,
                                          });
                                      }}
                                    />
                                  );
                                },
                              )}
                              {active
                                .filter((b) => localDay(b.start) === date)
                                .map((b) => {
                                  const time = formatTime(b.start).split(":");
                                  const top =
                                    (Number(time[0]) * 60 +
                                      Number(time[1]) -
                                      startHour * 60) *
                                    1.2;
                                  return (
                                    <button
                                      draggable={b.status !== "pending"}
                                      onDragStart={(e) =>
                                        e.dataTransfer.setData(
                                          "text/plain",
                                          b.id,
                                        )
                                      }
                                      key={b.id}
                                      className={`calendar-event event-${b.service}`}
                                      style={{
                                        top,
                                        height: Math.max(
                                          40,
                                          ((b.end - b.start) / 60000) * 1.2,
                                        ),
                                      }}
                                      onClick={() => setEdit(b)}
                                    >
                                      <strong>
                                        {b.customer.firstName}{" "}
                                        {b.customer.lastName}
                                      </strong>
                                      <span>
                                        {formatTime(b.start)} –{" "}
                                        {formatTime(b.end)}
                                      </span>
                                      <small>
                                        {
                                          SERVICES.find(
                                            (s) => s.id === b.service,
                                          )?.name
                                        }
                                      </small>
                                      {b.payment === "paid" && (
                                        <Check size={13} />
                                      )}
                                    </button>
                                  );
                                })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <ReservationList
                    bookings={active.filter(
                      (b) =>
                        localDay(b.start) >= weekDays[0] &&
                        localDay(b.start) <= weekDays[6],
                    )}
                    onEdit={setEdit}
                  />
                )}
                <div className="calendar-legend">
                  <span>
                    <i className="legend-first" />
                    Première consultation
                  </span>
                  <span>
                    <i className="legend-nature" />
                    Naturopathie
                  </span>
                  <span>
                    <i className="legend-energy" />
                    Énergétique
                  </span>
                  <span>
                    <i className="legend-open" />
                    Plage ouverte
                  </span>
                </div>
              </>
            )}
            {tab === "reservations" && (
              <section className="admin-panel">
                <div className="section-heading">
                  <label>
                    Rechercher un client
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Nom ou adresse e-mail"
                    />
                  </label>
                  <button
                    className="button small"
                    onClick={() => openBooking()}
                  >
                    <Plus size={17} />
                    Ajouter un rendez-vous
                  </button>
                </div>
                <div className="reservation-filters">
                  <label>Statut<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="all">Tous les rendez-vous</option>
                    {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select></label>
                  <a className="button outline small" href="/api/admin/export?format=csv" download><Download size={16} />Exporter les rendez-vous</a>
                </div>
                <ReservationList bookings={filtered} onEdit={setEdit} />
              </section>
            )}
            {tab === "tariffs" && <ServiceSettings settings={settings} onChange={setSettings} onSave={() => { void saveSettings(); }} saving={saving} />}
            {tab === "availability" && (
              <>
                <section className="admin-panel">
                  <h2>Votre rythme habituel</h2>
                  <p>
                    Les horaires sont définis en heure de Paris. Les rendez-vous
                    existants sont conservés lorsque vous modifiez vos plages.
                  </p>
                  <div className="weekly-settings">
                    {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                      <div className="weekly-row" key={day}>
                        <label className="checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(
                              settings.weekly[String(day)]?.length,
                            )}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                weekly: {
                                  ...settings.weekly,
                                  [day]: e.target.checked
                                    ? structuredClone(DEFAULT_DAY_WINDOWS)
                                    : [],
                                },
                              })
                            }
                          />
                          {days[day]}
                        </label>
                        <div>
                          {(settings.weekly[String(day)] || []).map((w, i) => (
                            <div className="time-range" key={i}>
                              <input
                                type="time"
                                aria-label={`Début ${days[day]}`}
                                step={900}
                                value={w.start}
                                onInput={(e) => updateWeeklyWindow(day, i, "start", e.currentTarget.value)}
                                onChange={(e) =>
                                  setSettings({
                                    ...settings,
                                    weekly: {
                                      ...settings.weekly,
                                      [day]: settings.weekly[String(day)].map(
                                        (v, j) =>
                                          i === j
                                            ? { ...v, start: e.target.value }
                                            : v,
                                      ),
                                    },
                                  })
                                }
                              />
                              <span>à</span>
                              <input
                                type="time"
                                aria-label={`Fin ${days[day]}`}
                                step={900}
                                value={w.end}
                                onInput={(e) => updateWeeklyWindow(day, i, "end", e.currentTarget.value)}
                                onChange={(e) =>
                                  setSettings({
                                    ...settings,
                                    weekly: {
                                      ...settings.weekly,
                                      [day]: settings.weekly[String(day)].map(
                                        (v, j) =>
                                          i === j
                                            ? { ...v, end: e.target.value }
                                            : v,
                                      ),
                                    },
                                  })
                                }
                              />
                              <button
                                className="icon-button"
                                aria-label="Supprimer cette plage"
                                onClick={() =>
                                  setSettings({
                                    ...settings,
                                    weekly: {
                                      ...settings.weekly,
                                      [day]: settings.weekly[
                                        String(day)
                                      ].filter((_, j) => j !== i),
                                    },
                                  })
                                }
                              >
                                <X size={16} />
                              </button>
                            </div>
                          ))}
                          {settings.weekly[String(day)]?.length > 0 ? (
                            <button
                              className="text-link plain-button"
                              onClick={() =>
                                setSettings({
                                  ...settings,
                                  weekly: {
                                    ...settings.weekly,
                                    [day]: [
                                      ...settings.weekly[String(day)],
                                      { start: "18:30", end: "20:30" },
                                    ],
                                  },
                                })
                              }
                            >
                              Ajouter une plage
                            </button>
                          ) : (
                            <span className="muted">Fermé</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <form className="booking-rules" onSubmit={(event) => { event.preventDefault(); void saveSettings(); }}>
                    <div className="form-two">
                      <label>Délai minimum avant un rendez-vous (heures)<input type="number" min={0} max={720} step={1} required value={settings.leadHours} onChange={(e) => setSettings({...settings, leadHours: Number(e.target.value)})} /></label>
                      <label>Réservations ouvertes pour les prochains (jours)<input type="number" min={1} max={365} step={1} required value={settings.horizonDays} onChange={(e) => setSettings({...settings, horizonDays: Number(e.target.value)})} /></label>
                    </div>
                    <button className="button" disabled={saving}>Enregistrer les horaires</button>
                  </form>
                </section>
                <section className="admin-panel">
                  <div className="section-heading">
                    <div>
                      <h2>Les jours particuliers</h2>
                      <p>
                        Une absence, un samedi ouvert ou une journée plus
                        courte.
                      </p>
                    </div>
                    <button
                      className="button outline small"
                      onClick={() =>
                        setException(localDay(Date.now() + 86400000))
                      }
                    >
                      <Plus size={17} />
                      Personnaliser une journée
                    </button>
                  </div>
                  {Object.entries(settings.exceptions).length ? (
                    Object.entries(settings.exceptions)
                      .sort()
                      .map(([date, windows]) => (
                        <div className="exception-row" key={date}>
                          <strong>
                            {formatDate(Date.parse(date + "T12:00Z"))}
                          </strong>
                          <span>
                            {windows.length
                              ? windows
                                  .map((w) => `${w.start} – ${w.end}`)
                                  .join(", ")
                              : "Indisponible toute la journée"}
                          </span>
                          <button
                            className="text-link plain-button"
                            onClick={() => setException(date)}
                          >
                            Modifier
                          </button>
                          <button
                            className="icon-button"
                            aria-label="Revenir aux horaires habituels"
                            onClick={() => {
                              const next = structuredClone(settings);
                              delete next.exceptions[date];
                              saveSettings(next);
                            }}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ))
                  ) : (
                    <p className="empty-small">
                      Aucune exception. Vos horaires habituels s’appliquent.
                    </p>
                  )}
                </section>
              </>
            )}
            {tab === "blog" && (
              <section className="admin-panel">
                <div className="section-heading">
                  <div>
                    <h2>Des mots à partager.</h2>
                    <p>
                      Rédigez vos articles et retrouvez-les dans le journal du
                      site.
                    </p>
                  </div>
                  <button
                    className="button small"
                    onClick={() =>
                      setPost({
                        id: crypto.randomUUID(),
                        title: "",
                        slug: "",
                        category: "Au quotidien",
                        excerpt: "",
                        body: "",
                        image: "ocean",
                        published: 0,
                        updated: Date.now(),
                      })
                    }
                  >
                    <Plus size={17} />
                    Nouvel article
                  </button>
                </div>
                <div className="admin-posts">
                  {data.posts.map((p) => (
                    <article key={p.id}>
                      <img src={postImage(p.image)} alt="" />
                      <div>
                        <span className={`badge ${p.published ? "green" : ""}`}>
                          {p.published ? "Publié" : "Brouillon"}
                        </span>
                        <h3>{p.title}</h3>
                        <p>{p.category}</p>
                      </div>
                      <button
                        className="button outline small"
                        onClick={() => {
                          setPost(p);
                          setPreview(false);
                        }}
                      >
                        Modifier
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            )}
            {tab === "settings" && (
              <>
                <section className="admin-panel">
                  <h2>Votre adresse professionnelle</h2>
                  <p>
                    Les nouvelles réservations et leurs modifications seront
                    envoyées à cette adresse.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveSettings();
                    }}
                  >
                    <label>
                      Adresse e-mail
                      <input
                        type="email"
                        value={settings.email}
                        onChange={(e) =>
                          setSettings({ ...settings, email: e.target.value })
                        }
                        placeholder="Votre future adresse professionnelle"
                      />
                    </label>
                    <button className="button small" disabled={saving}>
                      Enregistrer
                    </button>
                  </form>
                </section>
                <section className="admin-panel">
                  <h2>Les services de votre site</h2>
                  <div className="integration-list">
                    {[
                      [
                        ShieldCheck,
                        "Paiement BRED / Systempay",
                        data.integrations.payment,
                        "Le contrat et les accès de la banque permettront d’activer le paiement sécurisé.",
                      ],
                      [
                        Mail,
                        "E-mails de confirmation",
                        data.integrations.email,
                        "À connecter lorsque votre adresse professionnelle et votre domaine seront prêts.",
                      ],
                      [Video, "Visioconférence Google Meet", data.integrations.meeting, "Première consultation et suivi naturopathique. Le lien est inclus dans la confirmation."],
                      [
                        Phone,
                        "Soins énergétiques à distance",
                        true,
                        "Marie appelle avant de commencer le soin, puis après pour prévenir qu’il est terminé.",
                      ],
                    ].map(([Icon, title, ready, description]) => {
                      const I = Icon as typeof Mail;
                      return (
                        <div key={title as string}>
                          <I />
                          <div>
                            <strong>{title as string}</strong>
                            <p>{description as string}</p>
                          </div>
                          <span className={`badge ${ready ? "green" : ""}`}>
                            {ready ? "Configuré" : "À connecter"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
                <section className="admin-panel">
                  <h2>Exporter vos données</h2>
                  <p>Téléchargez vos rendez-vous, les fiches clients, les horaires, les tarifs, les articles, les textes du site et les photographies. Ce fichier contient les coordonnées de vos clients : conservez-le dans un espace privé.</p>
                  <a className="button outline small" href="/api/admin/export" download><Download size={16} />Télécharger mes données (JSON)</a>
                </section>
                <section className="admin-panel">
                  <h2>Ouvrir les réservations</h2>
                  <p>
                    Activez les réservations après la connexion des services,
                    les tests de paiement et la finalisation des informations
                    professionnelles.
                  </p>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={settings.bookingEnabled}
                      disabled={!data.integrations.live}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bookingEnabled: e.target.checked,
                        })
                      }
                    />
                    Accepter les réservations en ligne
                  </label>
                  <button
                    className="button small"
                    disabled={saving}
                    onClick={() => saveSettings()}
                  >
                    Enregistrer
                  </button>
                </section>
              </>
            )}
          </>
        )}
      </main>
      {exception && (
        <Modal
          title="Personnaliser une journée"
          close={() => setException(null)}
        >
          <ExceptionForm date={exception} settings={settings} saving={saving} error={error} onSave={async (date, windows) => {
            if (await saveSettings({...settings, exceptions: {...settings.exceptions, [date]: windows}})) setException(null);
          }} />
        </Modal>
      )}
      {edit && (
        <Modal title="Le rendez-vous" close={() => setEdit(null)}>
          <div className="booking-detail">
            <h3>
              {edit.customer.firstName} {edit.customer.lastName}
            </h3>
            <p>
              {edit.customer.email}
              <br />
              {edit.customer.address}, {edit.customer.postalCode}{" "}
              {edit.customer.city}, {edit.customer.country}
            </p>
            <p>
              <strong>Motif :</strong> {edit.customer.reason}
            </p>
            <p>
              {SERVICES.find((s) => s.id === edit.service)?.name} ·{" "}
              {edit.amount / 100} € · {durationText((edit.end - edit.start) / 60000)}
            </p>
            <p>
              <span className="badge">{statusLabel[edit.status]}</span>{" "}
              <span className="badge">{paymentLabel[edit.payment]}</span>
            </p>
            <p><strong>Téléphone :</strong> {edit.customer.phone ? <a className="text-link" href={`tel:${edit.customer.phone.replace(/[^+0-9]/g, "")}`}>{edit.customer.phone}</a> : "À renseigner"}</p>
            <p>{consultationMode(edit.service).detail}</p>
            <p><strong>Date de naissance :</strong> {formatBirthDate(edit.customer.birthDate)}</p>
            {consultationMode(edit.service).video && edit.meetingUrl && <p><a className="text-link" href={edit.meetingUrl} target="_blank" rel="noreferrer">Rejoindre la visioconférence</a></p>}
            {["confirmed", "manual"].includes(edit.status) && <CustomerEditor customer={edit.customer} service={edit.service} saving={saving} onSave={async (customer) => {
              if (await mutate(`/api/admin/booking/${edit.id}`, { action: "customer", customer, revision: edit.revision }, "PATCH")) setEdit(null);
            }} />}
            {edit.deliveryError && (
              <p className="notice">{edit.deliveryError}</p>
            )}
            <form
              className="client-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                if (
                  await mutate(
                    `/api/admin/booking/${edit.id}`,
                    {
                      action: "move",
                      start: parisTime(
                        String(f.get("date")),
                        String(f.get("time")),
                      ),
                      revision: edit.revision,
                    },
                    "PATCH",
                  )
                )
                  setEdit(null);
              }}
            >
              <div className="form-two">
                <label>
                  Date
                  <input
                    name="date"
                    type="date"
                    defaultValue={localDay(edit.start)}
                    required
                  />
                </label>
                <label>
                  Heure de Paris
                  <input
                    name="time"
                    type="time"
                    step={900}
                    defaultValue={formatTime(edit.start)}
                    required
                  />
                </label>
              </div>
              {["confirmed", "manual"].includes(edit.status) && (
                <button className="button" disabled={saving}>
                  Déplacer le rendez-vous
                </button>
              )}
            </form>
            <div className="detail-actions">
              {["confirmed", "manual", "cancelled"].includes(edit.status) && (
                <button
                  className="button outline small"
                  disabled={saving}
                  onClick={async () => {
                    if (
                      await mutate(
                        `/api/admin/booking/${edit.id}`,
                        { action: "retry", revision: edit.revision },
                        "PATCH",
                      )
                    )
                      setEdit(null);
                  }}
                >
                  Réessayer les confirmations
                </button>
              )}
              {["confirmed", "manual", "payment_review"].includes(
                edit.status,
              ) && (
                <button
                  className="button danger small"
                  disabled={saving}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        "Annuler ce rendez-vous ? Le client sera prévenu dès que les e-mails sont connectés. Un paiement déjà encaissé devra être remboursé depuis BRED.",
                      )
                    )
                      return;
                    if (
                      await mutate(
                        `/api/admin/booking/${edit.id}`,
                        { action: "cancel", revision: edit.revision },
                        "PATCH",
                      )
                    )
                      setEdit(null);
                  }}
                >
                  Annuler le rendez-vous
                </button>
              )}
              {edit.payment === "refund_due" && (
                <button
                  className="button outline small"
                  onClick={async () => {
                    if (
                      window.confirm(
                        "Confirmez-vous avoir effectué le remboursement dans BRED ?",
                      ) &&
                      (await mutate(
                        `/api/admin/booking/${edit.id}`,
                        { action: "refund-recorded", revision: edit.revision },
                        "PATCH",
                      ))
                    )
                      setEdit(null);
                  }}
                >
                  Enregistrer le remboursement effectué
                </button>
              )}
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
      {newBooking && (
        <Modal
          title="Ajouter un rendez-vous"
          close={() => setNewBooking(null)}
        >
          <form
            className="client-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const customer = {
                firstName: String(f.get("firstName")),
                birthDate: String(f.get("birthDate")),
                lastName: String(f.get("lastName")),
                email: String(f.get("email")),
                phone: String(f.get("phone")),
                address: String(f.get("address")),
                postalCode: String(f.get("postalCode")),
                city: String(f.get("city")),
                country: String(f.get("country")),
                reason: String(f.get("reason")),
                timezone: "Europe/Paris",
                consent: true,
              };
              if (
                await mutate("/api/admin/booking", {
                  service: f.get("service"),
                  start: parisTime(
                    String(f.get("date")),
                    String(f.get("time")),
                  ),
                  customer,
                })
              )
                setNewBooking(null);
            }}
          >
            <p>
              Le rendez-vous sera enregistré avec le statut « À régler ». Aucun
              paiement n’est prélevé.
            </p>
            <label>
              Consultation
              <select name="service" value={manualService} onChange={(event) => setManualService(event.target.value as ServiceId)}>
                {services.filter((s) => s.enabled).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.durationLabel}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-two">
              <label>
                Date
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={newBooking.date}
                />
              </label>
              <label>
                Heure de Paris
                <input
                  name="time"
                  type="time"
                  required
                  step={900}
                  defaultValue={newBooking.time}
                />
              </label>
            </div>
            <div className="form-two">
              <label>
                Prénom
                <input name="firstName" required />
              </label>
              <label>
                Nom
                <input name="lastName" required />
              </label>
            </div>
            <label>
              E-mail
              <input name="email" type="email" required />
            </label>
            <label>Date de naissance<input name="birthDate" type="date" required max={birthDateToday()} autoComplete="bday" /></label>
            <label>Téléphone avec indicatif {consultationMode(manualService).video ? "(facultatif)" : ""}<input name="phone" type="tel" required={!consultationMode(manualService).video} minLength={8} maxLength={35} placeholder="+33 6 12 34 56 78" /></label>
            <label>
              Adresse de facturation
              <input name="address" minLength={3} required />
            </label>
            <div className="form-two">
              <label>
                Code postal
                <input name="postalCode" required />
              </label>
              <label>
                Ville
                <input name="city" required />
              </label>
            </div>
            <label>
              Pays
              <input name="country" defaultValue="France" required />
            </label>
            <label>
              Motif
              <textarea name="reason" minLength={2} maxLength={2000} required />
            </label>
            <label className="checkbox">
              <input type="checkbox" required />
              Le client a accepté l’utilisation de ses coordonnées pour ce
              rendez-vous.
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="button" disabled={saving}>
              Créer le rendez-vous
            </button>
          </form>
        </Modal>
      )}
      {post && (
        <Modal
          title={post.title || "Un nouvel article"}
          close={() => setPost(null)}
        >
          <div className="editor-tabs">
            <button
              className={!preview ? "active" : ""}
              onClick={() => setPreview(false)}
            >
              Écrire
            </button>
            <button
              className={preview ? "active" : ""}
              onClick={() => setPreview(true)}
            >
              Aperçu
            </button>
          </div>
          {preview ? (
            <article className="article-preview">
              <img src={postImage(post.image)} alt="" />
              <span className="overline">{post.category}</span>
              <h2>{post.title || "Le titre de votre article"}</h2>
              <p className="lead">{post.excerpt}</p>
              {post.body.split(/\n\s*\n/).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </article>
          ) : (
            <form
              className="client-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!uploadingPost && await mutate("/api/admin/posts", post)) setPost(null);
              }}
            >
              <label>
                Titre
                <input
                  required
                  minLength={3}
                  maxLength={180}
                  value={post.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setPost({
                      ...post,
                      title,
                      slug: post.published
                        ? post.slug
                        : title
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-|-$/g, ""),
                    });
                  }}
                />
              </label>
              <label>
                Adresse de l’article
                <input
                  required
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  value={post.slug}
                  onChange={(e) => setPost({ ...post, slug: e.target.value })}
                />
              </label>
              <div className="form-two">
                <label>
                  Catégorie
                  <input
                    required
                    maxLength={80}
                    value={post.category}
                    onChange={(e) =>
                      setPost({ ...post, category: e.target.value })
                    }
                  />
                </label>
                <PhotoPicker value={postImage(post.image)} onBusy={setUploadingPost} onChange={(image) => setPost((current) => current ? { ...current, image } : current)} />
              </div>
              <label>
                Introduction
                <textarea
                  required
                  maxLength={400}
                  rows={2}
                  value={post.excerpt}
                  onChange={(e) =>
                    setPost({ ...post, excerpt: e.target.value })
                  }
                />
              </label>
              <label>
                Votre article
                <textarea
                  required
                  minLength={10}
                  maxLength={50000}
                  rows={12}
                  value={post.body}
                  onChange={(e) => setPost({ ...post, body: e.target.value })}
                />
                <small>
                  Séparez vos paragraphes par une ligne vide. La mise en page
                  reprend automatiquement les couleurs et la typographie du
                  site.
                </small>
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(post.published)}
                  onChange={(e) =>
                    setPost({ ...post, published: e.target.checked ? 1 : 0 })
                  }
                />
                Publier cet article sur le site
              </label>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="button" disabled={saving}>
                {post.published
                  ? "Enregistrer et publier"
                  : "Enregistrer le brouillon"}
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
function ReservationList({
  bookings,
  onEdit,
}: {
  bookings: Booking[];
  onEdit: (b: Booking) => void;
}) {
  if (!bookings.length)
    return (
      <div className="empty-state">
        <CalendarDays size={32} />
        <h3>De la place pour vos prochaines rencontres.</h3>
        <p>
          Aucun rendez-vous à afficher. Vous pouvez en ajouter ou ajuster vos
          disponibilités.
        </p>
      </div>
    );
  return (
    <div className="table-scroll">
      <table className="reservations-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Rendez-vous</th>
            <th>Consultation</th>
            <th>Statut</th>
            <th>Paiement</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.id}>
              <td>
                <strong>
                  {b.customer.firstName} {b.customer.lastName}
                </strong>
                <small>{b.customer.email}</small>
              </td>
              <td>
                {new Date(b.start).toLocaleDateString("fr-FR", {
                  timeZone: "Europe/Paris",
                })}
                <small>{formatTime(b.start)} · Paris</small>
              </td>
              <td>{SERVICES.find((s) => s.id === b.service)?.name}</td>
              <td>
                <span className="badge">{statusLabel[b.status]}</span>
              </td>
              <td>
                {paymentLabel[b.payment]}
                <small>{b.amount / 100} €</small>
              </td>
              <td>
                <button
                  className="text-link plain-button"
                  onClick={() => onEdit(b)}
                >
                  Voir
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
