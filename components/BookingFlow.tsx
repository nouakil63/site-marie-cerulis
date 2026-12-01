"use client";
import Link from "next/link";
import { birthDateToday, formatBirthDate } from "@/lib/birth-date";
import { useEffect, useState } from "react";
import { Text, ContentImage } from "@/components/SiteEditor";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Phone,
  Video,
  Clock,
  ShieldCheck,
  Globe2,
} from "lucide-react";
import {
  type Service,
  consultationMode,
  localDay,
  formatDate,
  formatTime,
  TIMEZONE,
  type Customer,
} from "@/lib/model";
const zones = [
  ["Europe/Paris", "Paris, Bruxelles, Genève"],
  ["America/Toronto", "Montréal, Québec"],
  ["America/Guadeloupe", "Guadeloupe"],
  ["America/Martinique", "Martinique"],
  ["America/Cayenne", "Guyane"],
  ["Indian/Reunion", "La Réunion"],
  ["Pacific/Noumea", "Nouvelle-Calédonie"],
  ["Pacific/Tahiti", "Tahiti"],
  ["Africa/Dakar", "Dakar"],
  ["Africa/Abidjan", "Abidjan"],
  ["Africa/Casablanca", "Casablanca"],
  ["Africa/Algiers", "Alger"],
  ["Africa/Tunis", "Tunis"],
  ["Africa/Kinshasa", "Kinshasa"],
  ["Indian/Mauritius", "Maurice"],
];
export default function BookingFlow({ initialServices, horizonDays }: { initialServices: Service[]; horizonDays: number }) {
  const [now] = useState(() => Date.now());
  const [services, setServices] = useState(initialServices);
  const [monthSlots, setMonthSlots] = useState<Record<string, number[]>>({});
  const [step, setStep] = useState(1),
    [serviceId, setServiceId] = useState(initialServices[0]?.id || "premiere"),
    [date, setDate] = useState(() => localDay(Date.now())),
    [month, setMonth] = useState(() => new Date(date + "T12:00:00Z")),
    [selected, setSelected] = useState<number | null>(null),
    [timezone, setTimezone] = useState(TIMEZONE),
    [loading, setLoading] = useState(false),
    [enabled, setEnabled] = useState(false),
    [testMode, setTestMode] = useState(false),
    [previewMode, setPreviewMode] = useState(false),
    [previewId, setPreviewId] = useState(""),
    [error, setError] = useState(""),
    [submitting, setSubmitting] = useState(false),
    [customer, setCustomer] = useState<Customer | null>(null);
  const service = services.find((s) => s.id === serviceId) ?? services[0];
  const mode = consultationMode(service.id);
  const slots = monthSlots[date] ?? [];
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("consultation");
    if (initialServices.some((s) => s.id === id)) {
      // Initialize a deep link after hydration, without changing server-rendered output.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setServiceId(id as Service["id"]);
      setStep(2);
    }
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone) setTimezone(zone);
  }, []);
  useEffect(() => {
    if (!service) return;
    const controller = new AbortController();
    // This effect synchronizes the form with an abortable availability request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError("");
    setSelected(null);
    setMonthSlots({});
    fetch(`/api/availability?month=${monthKey}&service=${serviceId}`, {
      signal: controller.signal,
    })
      .then(async (r) => {
        const data = (await r.json()) as {
          error?: string;
          days: Record<string, number[]>;
          services: Service[];
          enabled: boolean;
          testMode: boolean;
          previewMode: boolean;
        };
        if (!r.ok) throw new Error(data.error);
        setMonthSlots(data.days);
        setServices(data.services);
        if (!data.services.some((s) => s.id === serviceId) && data.services.length) { setServiceId(data.services[0].id); setStep(1); }
        setDate((current) => data.days[current]?.length ? current : Object.keys(data.days).find((day) => data.days[day].length) || `${monthKey}-01`);
        setEnabled(data.enabled);
        setTestMode(data.testMode);
        setPreviewMode(data.previewMode);
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError(e.message);
          setMonthSlots({});
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [monthKey, serviceId]);
  // A changed day or consultation invalidates the previously selected appointment.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setSelected(null); }, [date, serviceId]);
  const start = new Date(month.getFullYear(), month.getMonth(), 1),
    offset = (start.getDay() + 6) % 7,
    monthLabel = month.toLocaleDateString("fr-FR", {
      month: "long",
      year: "numeric",
    }),
    today = localDay(now);
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(1 - offset + i);
    return {
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      day: d.getDate(),
      outside: d.getMonth() !== month.getMonth(),
    };
  });
  async function pay() {
    if (!customer || !selected) return;
    setSubmitting(true);
    setError("");
    try {
      const r = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service: serviceId,
          expectedAmount: Math.round(service.price * 100),
          expectedDuration: service.duration,
          start: selected,
          customer: { ...customer, timezone },
          website: "",
        }),
      });
      const result = (await r.json()) as {
        error?: string;
        action: string;
        fields: Record<string, string>;
        preview?: boolean;
        id?: string;
      };
      if (!r.ok) throw new Error(result.error);
      if (result.preview && result.id) { setPreviewId(result.id); setSubmitting(false); return; }
      const form = document.createElement("form");
      form.method = "POST";
      form.action = result.action;
      for (const [name, value] of Object.entries(result.fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = String(value);
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "La réservation n’a pas abouti.",
      );
      setSubmitting(false);
    }
  }
  if (previewId) return <section className="booking-empty"><h2>Votre réservation de test est enregistrée.</h2><p>Retrouvez-la dans le calendrier de l’administration. Aucun paiement n’a été encaissé, aucun e-mail n’a été envoyé.</p><a className="button" href="/admin">Voir le calendrier</a></section>;
  if (!service) return <div className="booking-empty"><h2>Une pause dans les réservations.</h2><p>Les consultations seront à nouveau proposées prochainement.</p><Link className="text-link" href="/">Revenir à l’accueil</Link></div>;
  return (
    <div className="booking-layout">
      <div className="booking-main">
        <ol className="steps" aria-label="Étapes de réservation">
          {["Consultation", "Créneau", "Coordonnées", "Récapitulatif"].map(
            (label, i) => (
              <li
                key={label}
                className={
                  step === i + 1 ? "current" : step > i + 1 ? "complete" : ""
                }
              >
                <button
                  disabled={i + 1 >= step}
                  onClick={() => setStep(i + 1)}
                  aria-current={step === i + 1 ? "step" : undefined}
                >
                  <span>{step > i + 1 ? <Check size={15} /> : i + 1}</span>
                  {label}
                </button>
              </li>
            ),
          )}
        </ol>
        {previewMode && <p className="notice">Test complet de réservation : un rendez-vous fictif sera enregistré dans le calendrier, sans paiement ni envoi d’e-mail.</p>}
        {testMode && (
          <p className="notice">
            Mode de test réservé à l’administration. Aucun encaissement réel ne
            sera effectué. Utilisez uniquement les moyens de paiement de test
            fournis par BRED.
          </p>
        )}
        {!enabled && (
          <p className="notice">
            Les réservations ouvriront prochainement. Vous pouvez découvrir les
            consultations et le calendrier ; aucun paiement n’est actuellement
            demandé.
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {step === 1 && (
          <section>
            <h2>Choisissez votre consultation.</h2>
            <div className="service-options">
              {services.map((s) => (
                <button
                  className={
                    serviceId === s.id
                      ? "service-option selected"
                      : "service-option"
                  }
                  key={s.id}
                  data-cms-section={`service-${s.id}`}
                  onClick={() => setServiceId(s.id)}
                  aria-pressed={serviceId === s.id}
                >
                  <span className="radio" />
                  <span>
                    <strong><Text section={`service-${s.id}`} field="name" /></strong>
                    <small><Text section={`service-${s.id}`} field="subtitle" /></small>
                    <span>{s.durationLabel} · {consultationMode(s.id).label}</span>
                  </span>
                  <b>{s.price} €</b>
                </button>
              ))}
            </div>
            <button className="button" onClick={() => setStep(2)}>
              Choisir un créneau
            </button>
          </section>
        )}
        {step === 2 && (
          <section>
            <h2>Trouvons le bon moment.</h2>
            <p>{mode.detail} Durée de la consultation : {service.durationLabel}.</p>
            <label className="zone-label">
              <Globe2 size={18} />
              Votre fuseau horaire
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                {!zones.some(([z]) => z === timezone) && (
                  <option value={timezone}>{timezone}</option>
                )}
                {zones.map(([z, label]) => (
                  <option key={z} value={z}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="date-slot-layout">
              <div className="date-calendar">
                <div className="month-bar">
                  <button
                    className="icon-button"
                    aria-label="Mois précédent"
                    disabled={monthKey <= today.slice(0, 7)}
                    onClick={() =>
                      setMonth(
                        new Date(month.getFullYear(), month.getMonth() - 1, 1),
                      )
                    }
                  >
                    <ChevronLeft />
                  </button>
                  <strong>{monthLabel}</strong>
                  <button
                    className="icon-button"
                    aria-label="Mois suivant"
                    disabled={monthKey >= localDay(now + horizonDays * 86400000).slice(0, 7)}
                    onClick={() =>
                      setMonth(
                        new Date(month.getFullYear(), month.getMonth() + 1, 1),
                      )
                    }
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="month-grid">
                  {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
                    <span className="day-name" key={i}>
                      {d}
                    </span>
                  ))}
                  {days.map((d) => (
                    <button
                      key={d.date}
                      disabled={
                        d.date < today ||
                        d.outside ||
                        Date.parse(d.date) > now + horizonDays * 86400000 || loading || !monthSlots[d.date]?.length
                      }
                      className={d.date === date && monthSlots[d.date]?.length ? "chosen" : monthSlots[d.date]?.length ? "available-day" : ""}
                      aria-label={new Date(
                        d.date + "T12:00Z",
                      ).toLocaleDateString("fr-FR", { dateStyle: "full" })}
                      aria-pressed={d.date === date && Boolean(monthSlots[d.date]?.length)}
                      onClick={() => setDate(d.date)}
                    >
                      {d.day}
                    </button>
                  ))}
                </div>
                <p className="calendar-key"><span aria-hidden="true" /> Jours avec des créneaux disponibles</p><small>Jours du calendrier : heure de Paris.</small>
              </div>
              <div className="slots-panel">
                <h3>{formatDate(Date.parse(date + "T12:00:00Z"))}</h3>
                {loading ? (
                  <p aria-live="polite">Recherche des créneaux…</p>
                ) : slots.length ? (
                  <>
                    <p className="muted">Horaires affichés : {timezone}</p>
                    <div className="slots">
                      {slots.map((s) => (
                        <button
                          key={s}
                          className={selected === s ? "chosen" : ""}
                          onClick={() => setSelected(s)}
                          aria-pressed={selected === s}
                        >
                          {formatTime(s, timezone)} – {formatTime(s + service.duration * 60000, timezone)}
                          {localDay(s, timezone) !== date && (
                            <small>{localDay(s, timezone)}</small>
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="empty-small">
                    Aucun créneau ce jour-ci.
                    <br />
                    Choisissez une autre date.
                  </p>
                )}
              </div>
            </div>
            <div className="actions">
              <button className="button ghost" onClick={() => setStep(1)}>
                Retour
              </button>
              <button
                className="button"
                disabled={!selected || loading}
                onClick={() => setStep(3)}
              >
                Continuer
              </button>
            </div>
          </section>
        )}
        {step === 3 && (
          <section>
            <h2>Faisons connaissance.</h2>
            <p>
              Ces informations permettent de préparer votre rendez-vous et votre
              facturation.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                setCustomer({
                  ...Object.fromEntries(data),
                  birthDate: String(data.get("birthDate")),
                  consent: true,
                  timezone,
                } as Customer);
                setStep(4);
              }}
              className="client-form"
            >
              <div className="form-two">
                <label>
                  Prénom
                  <input
                    name="firstName"
                    required
                    maxLength={80}
                    autoComplete="given-name"
                    defaultValue={customer?.firstName}
                  />
                </label>
                <label>
                  Nom
                  <input
                    name="lastName"
                    required
                    maxLength={80}
                    autoComplete="family-name"
                    defaultValue={customer?.lastName}
                  />
                </label>
              </div>
              <label>
                Adresse e-mail
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  defaultValue={customer?.email}
                />
              </label>
              <label>Date de naissance<input name="birthDate" type="date" required max={birthDateToday()} autoComplete="bday" defaultValue={customer?.birthDate} /></label>
              <label>
                Téléphone avec indicatif du pays {mode.video ? "(facultatif)" : ""}
                <input name="phone" type="tel" required={!mode.video} minLength={8} maxLength={35} autoComplete="tel" placeholder="Ex. +33 6 12 34 56 78" defaultValue={customer?.phone} />
                <small>{mode.video ? "Votre rendez-vous se déroule en visio." : "Marie vous appelle à ce numéro avant et après le soin."}</small>
              </label>
              <label>
                Adresse de facturation
                <input
                  name="address"
                  required
                  minLength={3}
                  maxLength={250}
                  autoComplete="street-address"
                  defaultValue={customer?.address}
                />
              </label>
              <div className="form-two">
                <label>
                  Code postal
                  <input
                    name="postalCode"
                    required
                    maxLength={20}
                    autoComplete="postal-code"
                    defaultValue={customer?.postalCode}
                  />
                </label>
                <label>
                  Ville
                  <input
                    name="city"
                    required
                    maxLength={100}
                    autoComplete="address-level2"
                    defaultValue={customer?.city}
                  />
                </label>
              </div>
              <label>
                Pays
                <input
                  name="country"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="country-name"
                  defaultValue={customer?.country || "France"}
                />
              </label>
              <label>
                Motif de la consultation
                <textarea
                  name="reason"
                  required
                  minLength={2}
                  maxLength={2000}
                  rows={4}
                  placeholder="En quelques mots, ce que vous aimeriez aborder…"
                  defaultValue={customer?.reason}
                />
                <small>
                  Quelques mots suffisent. Ne transmettez pas de dossier ni de
                  détail médical sensible.
                </small>
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  required
                  defaultChecked={customer?.consent}
                />
                J’accepte que ces informations soient utilisées pour organiser
                mon rendez-vous.{" "}
                <a href="/confidentialite" target="_blank" rel="noreferrer">
                  Confidentialité
                </a>
              </label>
              <div className="actions">
                <button
                  type="button"
                  className="button ghost"
                  onClick={() => setStep(2)}
                >
                  Retour
                </button>
                <button className="button">Vérifier ma réservation</button>
              </div>
            </form>
          </section>
        )}
        {step === 4 && customer && selected && (
          <section>
            <h2>Vérifiez votre rendez-vous.</h2>
            <div className="review">
              <h3><Text section={`service-${service.id}`} field="name" /></h3>
              <p>
                {formatDate(selected, timezone)} à{" "}
                {formatTime(selected, timezone)} – {formatTime(selected + service.duration * 60000, timezone)}
                <br />
                <small>{timezone}</small>
              </p>
              <hr />
              <p>
                <strong>
                  {customer.firstName} {customer.lastName}
                </strong>
                <br />
                Date de naissance : {formatBirthDate(customer.birthDate)}<br />{customer.email}<br />{customer.phone}
              </p>
              <p>
                {customer.address}
                <br />
                {customer.postalCode} {customer.city}, {customer.country}
              </p>
              <p>Motif : {customer.reason}</p>
              <hr />
              <p className="total">
                Total <strong>{service.price} €</strong>
              </p>
            </div>
            <p className="muted">
              {previewMode ? "En version de test, le rendez-vous sera enregistré sans paiement ni e-mail." : `La confirmation est envoyée par e-mail après validation du paiement. ${mode.detail}`}
            </p>
            <div className="actions">
              <button className="button ghost" onClick={() => setStep(3)}>
                Modifier mes informations
              </button>
              <button
                className="button"
                onClick={pay}
                disabled={!enabled || submitting}
              >
                {submitting
                  ? "En cours…"
                  : enabled
                    ? previewMode ? "Enregistrer la réservation de test" : testMode
                      ? `Tester le paiement de ${service.price} €`
                      : `Payer ${service.price} € avec BRED`
                    : "Ouverture prochaine"}
              </button>
            </div>
          </section>
        )}
      </div>
      <aside className="booking-summary">
        <ContentImage section="booking" alt="" data-cms-section="booking" />
        <div>
          <span className="overline"><Text section="booking" field="summary" /></span>
          <h3><Text section={`service-${service.id}`} field="name" /></h3>
          <p>
            <Clock />
            {service.durationLabel}
          </p>
          <p>
            {mode.video ? <Video /> : <Phone />}
            {mode.label}
          </p>
          {selected && (
            <p className="summary-date">
              {formatDate(selected, timezone)}
              <br />
              {formatTime(selected, timezone)} – {formatTime(selected + service.duration * 60000, timezone)} · {timezone}
            </p>
          )}
          <div className="summary-price">
            <span>Consultation</span>
            <strong>{service.price} €</strong>
          </div>
          <p className="small-text">
            <ShieldCheck />
            Paiement sécurisé via BRED
          </p>
        </div>
      </aside>
    </div>
  );
}
