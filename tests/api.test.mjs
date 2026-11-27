import test from "node:test";
import assert from "node:assert/strict";
import { localDay, parisTime } from "../lib/model.ts";
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:3000";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
  throw new Error("Integration tests require a local development server.");
const login = await fetch(origin + "/api/auth/sign-in/email", {
  method: "POST", headers: {"Content-Type":"application/json", Origin:origin},
  body: JSON.stringify({email: process.env.TEST_ADMIN_EMAIL || "norman@noks-consulting.com", password:process.env.TEST_ADMIN_PASSWORD}),
});
assert.equal(login.status, 200, "Test admin login failed");
const cookie = login.headers
  .getSetCookie()
  .map((s) => s.split(";")[0])
  .join("; ");
const customer = {
  firstName: "Test",
  lastName: "Automatique",
  email: "verification@example.com",
  address: "1 rue de Test",
  postalCode: "75001",
  city: "Paris",
  country: "France",
  reason: "Test local uniquement",
  timezone: "Europe/Paris",
  consent: true,
};
const created = [];
async function api(path, body, method = "POST", auth = true, csrf = true) {
  return fetch(origin + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Cookie: cookie } : {}),
      ...(csrf ? { Origin: origin } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
const baseline = await (await api("/api/admin/data", undefined, "GET")).json();
let date = localDay(Date.now() + 3 * 86400000);
while (![1, 2, 4, 5].includes(new Date(date + "T12:00Z").getUTCDay()))
  date = localDay(Date.parse(date + "T12:00Z") + 86400000);
const start = parisTime(date, "09:30");
await test("anonymous admin requests and missing origins are rejected", async () => {
  assert.equal(
    (await api("/api/admin/data", undefined, "GET", false)).status,
    403,
  );
  assert.equal(
    (await api("/api/admin/settings", baseline.settings, "POST", true, false))
      .status,
    403,
  );
});
await test("live booking remains closed before integrations are connected", async () => {
  assert.equal(
    (
      await api(
        "/api/booking",
        { service: "premiere", start, customer },
        "POST",
        false,
      )
    ).status,
    503,
  );
  assert.equal(
    (
      await api("/api/admin/settings", {
        ...baseline.settings,
        bookingEnabled: true,
      })
    ).status,
    409,
  );
});
await test("only one simultaneous overlapping reservation succeeds", async () => {
  const responses = await Promise.all([
    api("/api/admin/booking", { service: "premiere", start, customer }),
    api("/api/admin/booking", {
      service: "naturopathie",
      start: start + 15 * 60000,
      customer,
    }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  for (const r of responses) if (r.status === 201) created.push(await r.json());
  const slots = await (
    await api(
      `/api/availability?date=${date}&service=premiere`,
      undefined,
      "GET",
      false,
    )
  ).json();
  assert(!slots.slots.includes(start));
});
await test("move updates availability and rejects stale revisions", async () => {
  const b = created[0],
    target = parisTime(date, "14:00");
  const r = await api(
    `/api/admin/booking/${b.id}`,
    { action: "move", start: target, revision: b.revision },
    "PATCH",
  );
  assert.equal(r.status, 200);
  created[0] = await r.json();
  assert.equal(created[0].start, target);
  assert.equal(
    (
      await api(
        `/api/admin/booking/${b.id}`,
        { action: "move", start, revision: b.revision },
        "PATCH",
      )
    ).status,
    409,
  );
  const slots = await (
    await api(
      `/api/availability?date=${date}&service=premiere`,
      undefined,
      "GET",
      false,
    )
  ).json();
  assert(slots.slots.includes(start));
  assert(!slots.slots.includes(target));
});
await test("concurrent moves cannot leave stale locks", async () => {
  const b = created[0],
    targets = [parisTime(date, "10:00"), parisTime(date, "16:00")];
  const results = await Promise.all(
    targets.map((start) =>
      api(
        `/api/admin/booking/${b.id}`,
        { action: "move", start, revision: b.revision },
        "PATCH",
      ),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  created[0] = await results.find((r) => r.status === 200).json();
  const unused = targets.find((t) => t !== created[0].start);
  assert(
    (
      await (
        await api(
          `/api/availability?date=${date}&service=premiere`,
          undefined,
          "GET",
          false,
        )
      ).json()
    ).slots.includes(unused),
  );
});
await test("cancellation releases occupied time", async () => {
  const b = created[0],
    r = await api(
      `/api/admin/booking/${b.id}`,
      { action: "cancel", revision: b.revision },
      "PATCH",
    );
  assert.equal(r.status, 200);
  assert(
    (
      await (
        await api(
          `/api/availability?date=${date}&service=premiere`,
          undefined,
          "GET",
          false,
        )
      ).json()
    ).slots.includes(b.start),
  );
});
await test("exceptions persist and change public availability", async () => {
  assert.equal(
    (
      await api("/api/admin/settings", {
        ...baseline.settings,
        exceptions: { ...baseline.settings.exceptions, [date]: [] },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await (
        await api(
          `/api/availability?date=${date}&service=premiere`,
          undefined,
          "GET",
          false,
        )
      ).json()
    ).slots.length,
    0,
  );
  assert.equal(
    (await api("/api/admin/settings", baseline.settings)).status,
    200,
  );
});
await test("tariffs persist, quotes are checked and existing appointments retain their duration", async () => {
  let booking;
  try {
    const settings = structuredClone(baseline.settings);
    settings.services.premiere = { price: 105.5, duration: 90, enabled: true };
    assert.equal((await api("/api/admin/settings", settings)).status, 200);
    const monthly = await (await api(`/api/availability?month=${date.slice(0, 7)}&service=premiere`, undefined, "GET", false)).json();
    assert.equal(monthly.services.find(s => s.id === "premiere").price, 105.5);
    assert(monthly.days[date].includes(start));
    assert.equal((await api("/api/admin/booking", {service: "premiere", start, customer, expectedAmount: 9500, expectedDuration: 120})).status, 409);
    const response = await api("/api/admin/booking", {service: "premiere", start, customer, expectedAmount: 10550, expectedDuration: 90});
    assert.equal(response.status, 201);
    booking = await response.json();
    assert.equal(booking.amount, 10550);
    assert.equal(booking.end - booking.start, 90 * 60000);
    settings.services.premiere = {price: 115, duration: 60, enabled: false};
    assert.equal((await api("/api/admin/settings", settings)).status, 200);
    const closed = await (await api(`/api/availability?date=${date}&service=premiere`, undefined, "GET", false)).json();
    assert.deepEqual(closed.slots, []);
    assert(!closed.services.some(s => s.id === "premiere"));
    const moved = await api(`/api/admin/booking/${booking.id}`, {action: "move", start: parisTime(date, "14:00"), revision: booking.revision}, "PATCH");
    assert.equal(moved.status, 200);
    booking = await moved.json();
    assert.equal(booking.amount, 10550);
    assert.equal(booking.end - booking.start, 90 * 60000);
    const edited = await api(`/api/admin/booking/${booking.id}`, {action: "customer", customer: {...customer, firstName: "=2+2", city: "Lyon"}, revision: booking.revision}, "PATCH");
    assert.equal(edited.status, 200);
    booking = await edited.json();
    assert.equal(booking.customer.city, "Lyon");
    const csv = await api("/api/admin/export?format=csv", undefined, "GET");
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get("Content-Disposition"), /attachment/);
    assert((await csv.text()).includes("'=" + "2+2"));
    const backup = await (await api("/api/admin/export", undefined, "GET")).json();
    assert.equal(backup.bookings.find(b => b.id === booking.id).customer.city, "Lyon");
    assert.equal((await api("/api/admin/export", undefined, "GET", false)).status, 403);
  } finally {
    if (booking) await api(`/api/admin/booking/${booking.id}`, {action: "cancel", revision: booking.revision}, "PATCH");
    await api("/api/admin/settings", baseline.settings);
  }
});
await test("invalid tariffs and overlapping opening hours are rejected", async () => {
  const settings = structuredClone(baseline.settings);
  settings.services.premiere.price = -1;
  assert.equal((await api("/api/admin/settings", settings)).status, 400);
  settings.services.premiere.price = 95;
  settings.services.premiere.duration = 76;
  assert.equal((await api("/api/admin/settings", settings)).status, 400);
  settings.services.premiere.duration = 120;
  settings.weekly["1"] = [{start:"09:00",end:"12:00"},{start:"11:00",end:"14:00"}];
  assert.equal((await api("/api/admin/settings", settings)).status, 400);
});
await test("split exceptional openings and the booking horizon drive the month calendar", async () => {
  try {
    const settings = structuredClone(baseline.settings);
    settings.exceptions[date] = [{start:"08:00",end:"10:00"},{start:"15:00",end:"18:00"}];
    settings.horizonDays = 7;
    assert.equal((await api("/api/admin/settings", settings)).status, 200);
    const month = await (await api(`/api/availability?month=${date.slice(0, 7)}&service=naturopathie`, undefined, "GET", false)).json();
    assert(month.days[date].includes(parisTime(date,"08:00")));
    assert(!month.days[date].includes(parisTime(date,"10:00")));
    assert(month.days[date].includes(parisTime(date,"15:00")));
    const far = localDay(Date.now() + 20 * 86400000);
    assert.deepEqual((await (await api(`/api/availability?date=${far}&service=naturopathie`, undefined, "GET", false)).json()).slots, []);
    assert.equal((await api("/api/availability?month=2026-99&service=premiere", undefined, "GET", false)).status, 400);
  } finally { await api("/api/admin/settings", baseline.settings); }
});
await test("drafts stay private; publishing updates the blog", async () => {
  const post = {
    id: "test-local-post",
    slug: "test-local-post",
    title: "Article de test local",
    category: "Test",
    excerpt: "Contenu de test.",
    body: "Ceci est un article de test local uniquement.",
    image: "ocean",
    published: 0,
  };
  assert.equal((await api("/api/admin/posts", post)).status, 200);
  assert(
    !(await (await api("/api/posts", undefined, "GET", false)).json()).some(
      (p) => p.id === post.id,
    ),
  );
  assert.equal(
    (await api("/api/admin/posts", { ...post, published: 1 })).status,
    200,
  );
  assert(
    (await (await api("/api/posts", undefined, "GET", false)).json()).some(
      (p) => p.id === post.id,
    ),
  );
  assert.equal((await api("/api/admin/posts", post)).status, 200);
});
await test("forged payment notifications are rejected", async () => {
  assert.equal(
    (
      await fetch(origin + "/api/payment/notify", {
        method: "POST",
        body: new URLSearchParams({
          vads_order_id: created[0].id,
          signature: "forged",
          vads_trans_status: "CAPTURED",
        }),
      })
    ).status,
    403,
  );
});

await test("identity headers cannot bypass auth and public signup stays closed", async () => {
  const forged = await fetch(origin+"/api/admin/data", {headers:{"oai-authenticated-user-id":"local_seedy","oai-authenticated-user-email":"norman@noks-consulting.com"}});
  assert.equal(forged.status,403);
  const signup = await fetch(origin+"/api/auth/sign-up/email", {method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({email:"not-an-admin@example.com",password:"Testing-only-password",name:"Test"})});
  assert.equal(signup.status,400);
  const crossOrigin = await fetch(origin+"/api/admin/settings", {method:"POST",headers:{Cookie:cookie,Origin:"https://untrusted.example","Content-Type":"application/json"},body:JSON.stringify(baseline.settings)});
  assert.equal(crossOrigin.status,403);
});
await test("preview checkout stores a real test appointment without payment or delivery", async () => {
  const available = await (await api(`/api/availability?date=${date}&service=premiere`,undefined,"GET")).json();
  assert.equal(available.previewMode,true);
  const r = await api("/api/booking",{service:"premiere",start:available.slots[0],customer,expectedAmount:9500,expectedDuration:120});
  assert.equal(r.status,201);
  const response = await r.json();
  assert.equal(response.preview,true);
  assert.equal(response.action,undefined);
  const data = await (await api("/api/admin/data",undefined,"GET")).json();
  const booking = data.bookings.find(b=>b.id===response.id);
  assert.equal(booking.payment,"unpaid");
  assert.equal(booking.clientSent,0);
  assert.equal(booking.meetingUrl,null);
  assert.equal((await api(`/api/admin/booking/${booking.id}`,{action:"cancel",revision:booking.revision},"PATCH")).status,200);
});
await test("signout invalidates the administrative session",async()=>{
  const r = await fetch(origin+"/api/auth/sign-out",{method:"POST",headers:{Origin:origin,Cookie:cookie,"Content-Type":"application/json"},body:"{}"});
  assert.equal(r.status,200);
  assert.equal((await api("/api/admin/data",undefined,"GET")).status,403);
});
