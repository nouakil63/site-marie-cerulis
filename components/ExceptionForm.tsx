"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { DEFAULT_DAY_WINDOWS, type Window, type Settings } from "@/lib/model";

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const clock = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
function blocks(windows: Window[]) {
  return windows.flatMap((window) => {
    const result: Window[] = [];
    for (let start = minutes(window.start); start + 120 <= minutes(window.end); start += 120)
      result.push({ start: clock(start), end: clock(start + 120) });
    return result;
  });
}
export default function ExceptionForm({ date, settings, onSave, saving, error }: {
  date: string; settings: Pick<Settings, "weekly" | "exceptions">;
  onSave: (date: string, windows: Window[]) => void; saving: boolean; error: string;
}) {
  function windowsFor(day: string) { return settings.exceptions[day] ?? settings.weekly[String(new Date(day + "T12:00Z").getUTCDay())] ?? []; }
  const initialWindows = windowsFor(date);
  const [selectedDate, setSelectedDate] = useState(date);
  const [closed, setClosed] = useState(initialWindows.length === 0);
  const [windows, setWindows] = useState<Window[]>(blocks(initialWindows.length ? initialWindows : DEFAULT_DAY_WINDOWS));
  const [extraStart, setExtraStart] = useState("18:30");
  const extraEnd = clock(minutes(extraStart) + 120);
  const extraValid = Boolean(extraStart) && minutes(extraStart) + 120 < 1440 && !windows.some((w) => extraStart < w.end && extraEnd > w.start);
  function toggle(window: Window) {
    setWindows((current) => current.some((w) => w.start === window.start && w.end === window.end)
      ? current.filter((w) => w.start !== window.start || w.end !== window.end)
      : [...current, window].sort((a, b) => a.start.localeCompare(b.start)));
  }
  return <form className="client-form" onSubmit={(event) => {
    event.preventDefault();
    onSave(selectedDate, closed ? [] : windows);
  }}>
    <p>Choisissez les créneaux ouverts pour cette journée. Chaque créneau dure 2 heures. Les rendez-vous déjà réservés restent conservés.</p>
    <label>Date<input name="date" type="date" required value={selectedDate} onChange={(event) => {
      const next = event.target.value; setSelectedDate(next);
      if (!next) return;
      const openings = windowsFor(next); setClosed(openings.length === 0);
      setWindows(blocks(openings.length ? openings : DEFAULT_DAY_WINDOWS));
    }} /></label>
    <label className="checkbox"><input type="checkbox" checked={closed} onChange={(event) => setClosed(event.target.checked)} />Fermer toute la journée</label>
    {!closed && <>
      <fieldset className="day-slot-options"><legend>Créneaux ouverts</legend>
        {DEFAULT_DAY_WINDOWS.map((window) => {
          const checked = windows.some((w) => w.start === window.start && w.end === window.end);
          const conflict = !checked && windows.some((w) => window.start < w.end && window.end > w.start);
          return <label className="checkbox" key={window.start}><input type="checkbox" checked={checked} disabled={conflict} onChange={() => toggle(window)} />{window.start} – {window.end}</label>;
        })}
      </fieldset>
      {windows.filter((w) => !DEFAULT_DAY_WINDOWS.some((d) => d.start === w.start && d.end === w.end)).map((window) => <div className="exception-window" key={window.start}>
        <span>{window.start} – {window.end}</span><button type="button" className="icon-button" aria-label={`Fermer le créneau ${window.start} – ${window.end}`} onClick={() => toggle(window)}><X size={16} /></button>
      </div>)}
      <details><summary>Ouvrir un autre créneau de 2 heures</summary>
        <label>Heure de début<input type="time" step={900} max="21:45" value={extraStart} onChange={(event) => setExtraStart(event.target.value)} /></label>
        <button type="button" className="button outline small" disabled={!extraValid || windows.length >= 8} onClick={() => toggle({start:extraStart,end:extraEnd})}><Plus size={16} />Ouvrir {extraStart} – {extraEnd}</button>
      </details>
    </>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button" disabled={saving}>Enregistrer cette journée</button>
  </form>;
}
