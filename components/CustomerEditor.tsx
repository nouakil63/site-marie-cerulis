"use client";
import { birthDateToday } from "@/lib/birth-date";
import { consultationMode, type Customer, type ServiceId } from "@/lib/model";

export default function CustomerEditor({ customer, service, onSave, saving }: {
  customer: Customer; service: ServiceId; onSave: (value: Customer) => void; saving: boolean;
}) {
  return <details className="customer-editor">
    <summary>Modifier la fiche client</summary>
    <form className="client-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      onSave({ ...customer, ...Object.fromEntries(form), birthDate: String(form.get("birthDate")) } as Customer);
    }}>
      <div className="form-two">
        <label>Prénom<input name="firstName" required maxLength={80} defaultValue={customer.firstName} /></label>
        <label>Nom<input name="lastName" required maxLength={80} defaultValue={customer.lastName} /></label>
      </div>
      <label>Date de naissance<input name="birthDate" type="date" required max={birthDateToday()} autoComplete="bday" defaultValue={customer.birthDate || ""} /></label>
      <label>E-mail<input name="email" type="email" required maxLength={254} defaultValue={customer.email} /></label>
      <label>Téléphone avec indicatif {consultationMode(service).video ? "(facultatif)" : ""}<input name="phone" type="tel" required={!consultationMode(service).video} minLength={8} maxLength={35} autoComplete="tel" defaultValue={customer.phone || ""} /></label>
      <label>Adresse de facturation<input name="address" required minLength={3} maxLength={250} defaultValue={customer.address} /></label>
      <div className="form-two">
        <label>Code postal<input name="postalCode" required maxLength={20} defaultValue={customer.postalCode} /></label>
        <label>Ville<input name="city" required maxLength={100} defaultValue={customer.city} /></label>
      </div>
      <label>Pays<input name="country" required minLength={2} maxLength={100} defaultValue={customer.country} /></label>
      <label>Motif<textarea name="reason" required minLength={2} maxLength={2000} defaultValue={customer.reason} /></label>
      <button className="button small" disabled={saving}>Enregistrer la fiche client</button>
    </form>
  </details>;
}
