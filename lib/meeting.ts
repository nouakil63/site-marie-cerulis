import type { Booking } from "./model";

async function googleToken(secrets: Record<string, string | undefined>, request: typeof fetch) {
  if (!secrets.GOOGLE_REFRESH_TOKEN)
    throw new Error("La visioconférence reste à connecter.");
  const r = await request("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: secrets.GOOGLE_CLIENT_ID || "",
      client_secret: secrets.GOOGLE_CLIENT_SECRET || "",
      refresh_token: secrets.GOOGLE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  const data = (await r.json()) as { access_token?: string };
  if (!r.ok || !data.access_token)
    throw new Error("Connexion Google à vérifier.");
  return data.access_token;
}
export async function syncMeeting(booking: Pick<Booking, "id" | "service" | "start" | "end" | "status" | "eventId">, secrets: Record<string, string | undefined>, request: typeof fetch = fetch) {
  if (booking.service === "energetique") return null;
  if (booking.status === "cancelled" && !booking.eventId && !secrets.GOOGLE_REFRESH_TOKEN) return null;
  const token = await googleToken(secrets, request);
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(secrets.GOOGLE_CALENDAR_ID || "primary")}/events`;
  const id = booking.eventId || booking.id.replaceAll("-", "");
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
  if (booking.status === "cancelled") {
    const r = await request(`${base}/${id}?sendUpdates=none`, {
      method: "DELETE",
      headers,
    });
    if (!r.ok && r.status !== 404 && r.status !== 410)
      throw new Error("Annulation de la visioconférence à réessayer.");
    return null;
  }
  let r = await request(`${base}/${id}`, { headers });
  const dates = {
    start: {
      dateTime: new Date(booking.start).toISOString(),
      timeZone: "Europe/Paris",
    },
    end: {
      dateTime: new Date(booking.end).toISOString(),
      timeZone: "Europe/Paris",
    },
  };
  if (r.status === 404)
    r = await request(`${base}?conferenceDataVersion=1&sendUpdates=none`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id,
        summary: `Consultation avec Marie Gueuns`,
        ...dates,
        conferenceData: {
          createRequest: {
            requestId: id,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      }),
    });
  else if (r.ok)
    r = await request(`${base}/${id}?conferenceDataVersion=1&sendUpdates=none`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(dates),
    });
  if (r.status === 409) r = await request(`${base}/${id}`, { headers });
  if (!r.ok) throw new Error("Création du lien Google Meet à réessayer.");
  const event = (await r.json()) as {
    hangoutLink?: string;
    conferenceData?: {
      entryPoints?: { entryPointType: string; uri: string }[];
    };
  };
  const url =
    event.hangoutLink ||
    event.conferenceData?.entryPoints?.find((x) => x.entryPointType === "video")
      ?.uri;
  if (!url)
    throw new Error(
      "Google prépare le lien de visioconférence. Réessayer dans un instant.",
    );
  return { id, url };
}
