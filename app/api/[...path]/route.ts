import { getSiteContent, contentSchema, saveContent, uploadMedia, readMedia, exportSiteContent } from "@/lib/content-server";
import { z } from "zod";
import {
  database,
  getSettings,
  integrations,
  adminAllowed,
  requireAdmin,
  sameOrigin,
  jsonBody,
  HttpError,
  settingsSchema,
  bookingSchema,
  availableSlots,
  monthAvailability,
  customerSchema,
  createBooking,
  rateLimit,
  getBooking,
  expireHolds,
  mapBooking,
  listPosts,
  postSchema,
  savePost,
  secrets,
  previewBookingAllowed,
} from "@/lib/server";
import { paymentForm, deliverBooking } from "@/lib/integrations";
import { verifyPayment } from "@/lib/payment";
import { getServices, localDay, slotParts } from "@/lib/model";
import { bookingsCsv } from "@/lib/export";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
async function handle(request: Request) {
  try {
    const url = new URL(request.url),
      path = url.pathname.replace("/api/", ""),
      method = request.method,
      db = database();
    if (path.startsWith("media/") && method === "GET") return await readMedia(path.slice(6));
    if (path === "site-content" && method === "GET") return json(await getSiteContent());
    if (path === "payment/notify" && method === "POST") {
      const text = await request.text();
      if (text.length > 30_000)
        throw new HttpError(413, "Requête trop longue.");
      const params = new URLSearchParams(text),
        fields: Record<string, string> = {};
      for (const [key, value] of params) {
        if (Object.hasOwn(fields, key))
          throw new HttpError(400, "Paramètre dupliqué.");
        fields[key] = value;
      }
      if (!(await verifyPayment(fields, secrets.BRED_KEY)))
        throw new HttpError(403, "Signature invalide.");
      const booking = await getBooking(fields.vads_order_id);
      if (
        fields.vads_site_id !== secrets.BRED_SITE_ID ||
        fields.vads_ctx_mode !== (secrets.BRED_MODE || "TEST") ||
        fields.vads_currency !== "978" ||
        fields.vads_amount !== String(booking.amount) ||
        fields.vads_trans_id !== booking.transaction ||
        fields.vads_trans_date !== booking.transactionDate
      )
        throw new HttpError(400, "Transaction incohérente.");
      if (["AUTHORISED", "CAPTURED"].includes(fields.vads_trans_status)) {
        if (booking.payment !== "paid" && booking.payment !== "refund_due") {
          const expected = slotParts(booking.start, booking.end).length;
          await db.batch([
            db
              .prepare(
                "UPDATE bookings SET status=CASE WHEN status='pending' AND hold_until>? AND (SELECT COUNT(*) FROM slot_locks WHERE booking_id=bookings.id)=? THEN 'confirmed' ELSE 'payment_review' END,payment='paid' WHERE id=? AND payment NOT IN ('paid','refund_due')",
              )
              .bind(Date.now(), expected, booking.id),
            db
              .prepare(
                "DELETE FROM slot_locks WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND status='payment_review')",
              )
              .bind(booking.id, booking.id),
          ]);
        }
        const current = await getBooking(booking.id);
        if (current.status === "confirmed") await deliverBooking(booking.id);
      } else if (
        ["REFUSED", "CANCELLED", "ABANDONED", "EXPIRED"].includes(
          fields.vads_trans_status,
        )
      ) {
        await db.batch([
          db
            .prepare(
              "DELETE FROM slot_locks WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND status='pending')",
            )
            .bind(booking.id, booking.id),
          db
            .prepare(
              "UPDATE bookings SET status='cancelled',payment='failed' WHERE id=? AND status='pending'",
            )
            .bind(booking.id),
        ]);
      }
      return new Response("OK", { headers: { "Cache-Control": "no-store" } });
    }
    if (method !== "GET") sameOrigin(request);
    if (path === "availability" && method === "GET") {
      const settings = await getSettings(),
        config = integrations(settings);
      const testMode =
        config.mode === "TEST" &&
        config.payment &&
        config.email &&
        (url.searchParams.get("service") === "energetique" || config.meeting) &&
        (await adminAllowed());
      const previewMode = await previewBookingAllowed();
      return json({
        ...(url.searchParams.has("month") ? { days: await monthAvailability(url.searchParams.get("month")!, url.searchParams.get("service") || "") } : { slots: await availableSlots(
          url.searchParams.get("date") || "",
          url.searchParams.get("service") || "",
        ) }),
        services: getServices(settings, await getSiteContent()).filter((s) => s.enabled),
        horizonDays: settings.horizonDays,
        enabled: (settings.bookingEnabled && config.live) || testMode || previewMode,
        previewMode,
        testMode,
      });
    }
    if (path === "booking" && method === "POST") {
      await rateLimit(request);
      const preview = await previewBookingAllowed();
      const booking = await createBooking(
        bookingSchema.parse(await jsonBody(request)), preview,
      );
      if (preview) return json({ preview: true, id: booking.id }, 201);
      return json(await paymentForm(booking, url.origin), 201);
    }
    if (path === "posts" && method === "GET") return json(await listPosts());
    if (!path.startsWith("admin/"))
      throw new HttpError(404, "Page introuvable.");
    await requireAdmin();
    if (path === "admin/content" && method === "POST") return json(await saveContent(contentSchema.parse(await jsonBody(request))));
    if (path === "admin/media" && method === "POST") return json(await uploadMedia(request), 201);
    if (path === "admin/export" && method === "GET") {
      await expireHolds();
      const bookings = (await db.prepare("SELECT * FROM bookings ORDER BY start").all()).results.map(mapBooking);
      const csv = url.searchParams.get("format") === "csv";
      const body = csv ? bookingsCsv(bookings) : JSON.stringify({ ...(await exportSiteContent()), version: 2, exportedAt: new Date().toISOString(), settings: await getSettings(), bookings, posts: await listPosts(true) }, null, 2);
      return new Response(body, { headers: {
        "Content-Type": csv ? "text/csv; charset=utf-8" : "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="marie-${csv ? "rendez-vous" : "donnees"}-${localDay(Date.now())}.${csv ? "csv" : "json"}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      } });
    }
    if (path === "admin/data" && method === "GET") {
      await expireHolds();
      const settings = await getSettings(),
        rows = await db.prepare("SELECT * FROM bookings ORDER BY start").all();
      return json({
        settings,
        content: await getSiteContent(),
        integrations: integrations(settings),
        bookings: rows.results.map(mapBooking),
        posts: await listPosts(true),
      });
    }
    if (path === "admin/settings" && method === "POST") {
      const settings = settingsSchema.parse(await jsonBody(request));
      if (settings.bookingEnabled && !integrations(settings).live)
        throw new HttpError(
          409,
          "Connectez les e-mails et BRED avant d’ouvrir les réservations.",
        );
      await db
        .prepare(
          "INSERT INTO settings (id,value) VALUES ('general',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value",
        )
        .bind(JSON.stringify(settings))
        .run();
      return json({ ok: true });
    }
    if (path === "admin/booking" && method === "POST") {
      const booking = await createBooking(
        bookingSchema.parse(await jsonBody(request)),
        true,
      );
      try {
        await deliverBooking(booking.id);
      } catch {
        /* Appointment persists; the admin sees and can retry delivery. */
      }
      return json(await getBooking(booking.id), 201);
    }
    if (path.startsWith("admin/booking/") && method === "PATCH") {
      const id = path.split("/")[2],
        booking = await getBooking(id);
      const data = z
        .object({
          action: z.enum(["move", "cancel", "retry", "refund-recorded", "customer"]),
          start: z.number().int().optional(),
          customer: customerSchema.optional(),
          revision: z.number().int(),
        })
        .parse(await jsonBody(request));
      if (data.revision !== booking.revision)
        throw new HttpError(
          409,
          "Le rendez-vous a été modifié. Rechargez le calendrier.",
        );
      if (data.action === "retry") {
        await deliverBooking(id);
        return json({ ok: true });
      }
      if (data.action === "refund-recorded") {
        if (booking.payment !== "refund_due")
          throw new HttpError(409, "Aucun remboursement à confirmer.");
        await db
          .prepare(
            "UPDATE bookings SET payment='refunded',revision=revision+1 WHERE id=? AND revision=?",
          )
          .bind(id, data.revision)
          .run();
        return json({ ok: true });
      }
      if (!["confirmed", "manual", "payment_review"].includes(booking.status))
        throw new HttpError(
          409,
          "Seuls les rendez-vous confirmés peuvent être modifiés.",
        );
      if (data.action === "customer") {
        if (!data.customer || !["confirmed", "manual"].includes(booking.status))
          throw new HttpError(400, "La fiche ne peut pas être modifiée pour ce rendez-vous.");
        if (booking.service === "energetique" && !data.customer.phone) throw new HttpError(400, "Le téléphone est nécessaire pour le soin énergétique.");
        const result = await db.prepare("UPDATE bookings SET customer=?,client_sent=0,admin_sent=0,revision=revision+1 WHERE id=? AND revision=?")
          .bind(JSON.stringify(data.customer), id, data.revision).run();
        if (result.meta.changes !== 1) throw new HttpError(409, "Le rendez-vous vient de changer. Rechargez le calendrier.");
      } else if (data.action === "cancel") {
        const result = await db.batch([
          db
            .prepare(
              "UPDATE bookings SET status='cancelled',payment=CASE WHEN payment='paid' THEN 'refund_due' ELSE payment END,client_sent=0,admin_sent=0,revision=revision+1 WHERE id=? AND revision=?",
            )
            .bind(id, data.revision),
          db
            .prepare(
              "DELETE FROM slot_locks WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND status='cancelled')",
            )
            .bind(id, id),
        ]);
        if (result[0].meta.changes !== 1)
          throw new HttpError(
            409,
            "Le rendez-vous vient de changer. Rechargez le calendrier.",
          );
      } else {
        if (booking.status === "payment_review")
          throw new HttpError(
            409,
            "Ce paiement tardif doit être vérifié avant de créer un nouveau rendez-vous.",
          );
        const duration = (booking.end - booking.start) / 60000;
        if (
          !data.start ||
          !(
            await availableSlots(localDay(data.start), booking.service, id, duration)
          ).includes(data.start)
        )
          throw new HttpError(
            409,
            "Ce créneau est fermé ou déjà occupé. Ouvrez cette plage horaire si nécessaire.",
          );
        const end = data.start + duration * 60000;
        try {
          // Optimistic revision guard inside the same atomic batch; a stale write forces rollback.
          const result = await db.batch([
            db
              .prepare(
                "DELETE FROM slot_locks WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND revision=?)",
              )
              .bind(id, id, data.revision),
            ...slotParts(data.start, end).map((t) =>
              db
                .prepare(
                  "INSERT INTO slot_locks(start,booking_id) SELECT ?,? WHERE EXISTS(SELECT 1 FROM bookings WHERE id=? AND revision=?)",
                )
                .bind(t, id, id, data.revision),
            ),
            db
              .prepare(
                "UPDATE bookings SET start=?,end=?,revision=revision+1,client_sent=0,admin_sent=0 WHERE id=? AND revision=?",
              )
              .bind(data.start, end, id, data.revision),
          ]);
          if (result[result.length - 1].meta.changes !== 1)
            throw new Error("Stale revision");
        } catch {
          throw new HttpError(
            409,
            "Le créneau vient d’être pris ou le rendez-vous a changé. Rechargez le calendrier.",
          );
        }
      }
      try {
        await deliverBooking(id);
      } catch {
        /* Delivery remains visibly pending. */
      }
      return json(await getBooking(id));
    }
    if (path === "admin/posts" && method === "POST") {
      const post = postSchema.parse(await jsonBody(request));
      await savePost(post);
      return json({ ok: true });
    }
    throw new HttpError(404, "Action introuvable.");
  } catch (error) {
    if (error instanceof z.ZodError)
      return json(
        {
          error: "Vérifiez les champs du formulaire.",
          fields: error.flatten(),
        },
        400,
      );
    if (error instanceof HttpError)
      return json({ error: error.message }, error.status);
    console.error("API error", error instanceof Error ? error.name : "Unknown");
    return json(
      { error: "Cette opération n’a pas abouti. Réessayez dans un instant." },
      500,
    );
  }
}
export const GET = handle,
  POST = handle,
  PATCH = handle;
