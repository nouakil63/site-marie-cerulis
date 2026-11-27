"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function AdminLogin() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return <form className="admin-login" onSubmit={async (event) => {
    event.preventDefault(); setPending(true); setError("");
    const fields = new FormData(event.currentTarget);
    try {
      const result = await authClient.signIn.email({ email: String(fields.get("email")), password: String(fields.get("password")) });
      if (result.error) setError("Connexion impossible. Vérifiez vos identifiants ou réessayez dans une minute.");
      else window.location.assign("/admin");
    } catch { setError("La connexion n’a pas abouti. Réessayez."); }
    finally { setPending(false); }
  }}>
    <label>E-mail d’accès<input name="email" type="email" autoComplete="username" required /></label>
    <label>Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label>
    {error && <p role="alert">{error}</p>}
    <button className="button" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
  </form>;
}
