"use client";
import { getServices, type Settings, type ServiceId, type ServiceOptions } from "@/lib/model";

export default function ServiceSettings({ settings, onChange, onSave, saving }: {
  settings: Settings; onChange: (value: Settings) => void;
  onSave: () => void; saving: boolean;
}) {
  function update(id: ServiceId, patch: Partial<ServiceOptions>) {
    onChange({ ...settings, services: { ...settings.services, [id]: { ...settings.services[id], ...patch } } });
  }
  return <section className="admin-panel">
    <h2>Vos consultations et leurs tarifs</h2>
    <p>Chaque rendez-vous réserve actuellement deux heures au calendrier. Le suivi naturopathique est affiché à 1 h 15 pour le client. La durée affichée se modifie en cliquant sur l’accompagnement dans l’éditeur du site. Les changements s’appliquent aux nouvelles réservations. Chaque rendez-vous déjà enregistré conserve son montant et sa durée.</p>
    <form onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <div className="tariff-list">
        {getServices(settings).map((service) => <fieldset key={service.id} className="tariff-row">
          <legend>{service.name}</legend>
          <p>{service.subtitle}</p>
          <div className="form-two">
            <label>Tarif en euros<input aria-label={`Tarif ${service.name}`} type="number" min={1} max={10000} step="0.01" required value={service.price} onChange={(event) => update(service.id, { price: Number(event.target.value) })} /></label>
            <label>Durée réservée<select aria-label={`Durée ${service.name}`} value={service.duration} onChange={(event) => update(service.id, { duration: Number(event.target.value) })}>
              {Array.from({ length: 16 }, (_, index) => (index + 1) * 15).map((duration) => <option key={duration} value={duration}>{duration} minutes</option>)}
            </select></label>
          </div>
          <label className="checkbox"><input type="checkbox" checked={service.enabled} onChange={(event) => update(service.id, { enabled: event.target.checked })} />Proposer cette consultation sur le site</label>
        </fieldset>)}
      </div>
      <button className="button" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer les tarifs"}</button>
    </form>
  </section>;
}
