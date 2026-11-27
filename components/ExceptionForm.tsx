"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Window } from "@/lib/model";

export default function ExceptionForm({ date, initialWindows, onSave, saving, error }: {
  date: string; initialWindows: Window[];
  onSave: (date: string, windows: Window[]) => void; saving: boolean; error: string;
}) {
  const [closed, setClosed] = useState(initialWindows.length === 0);
  const [windows, setWindows] = useState<Window[]>(initialWindows.length ? initialWindows : [{ start: "09:30", end: "18:00" }]);
  function updateWindow(index: number, side: "start" | "end", time: string) {
    setWindows((current) => current.map((value, i) => i === index ? { ...value, [side]: time } : value));
  }
  return <form className="client-form" onSubmit={(event) => {
    event.preventDefault();
    onSave(String(new FormData(event.currentTarget).get("date")), closed ? [] : windows);
  }}>
    <p>Ces plages remplacent les horaires habituels pour la journée choisie.</p>
    <label>Date<input name="date" type="date" required defaultValue={date} /></label>
    <label className="checkbox"><input type="checkbox" checked={closed} onChange={(event) => setClosed(event.target.checked)} />Indisponible toute la journée</label>
    {!closed && <>
      {windows.map((window, index) => <div className="exception-window" key={index}>
        <label>Ouverture<input type="time" step={900} required value={window.start} onInput={(event) => updateWindow(index, "start", event.currentTarget.value)} onChange={(event) => updateWindow(index, "start", event.target.value)} /></label>
        <label>Fermeture<input type="time" step={900} required value={window.end} onInput={(event) => updateWindow(index, "end", event.currentTarget.value)} onChange={(event) => updateWindow(index, "end", event.target.value)} /></label>
        <button type="button" className="icon-button" aria-label={`Retirer la plage ${index + 1}`} disabled={windows.length === 1} onClick={() => setWindows(windows.filter((_, i) => i !== index))}><X size={16} /></button>
      </div>)}
      <button type="button" className="button outline small" disabled={windows.length >= 8} onClick={() => setWindows([...windows, { start: "18:00", end: "19:00" }])}><Plus size={16} />Ajouter une plage</button>
    </>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button" disabled={saving}>Enregistrer cette journée</button>
  </form>;
}
