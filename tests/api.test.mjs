import test from "node:test";
import { createHash, randomUUID } from "node:crypto";
const testIp = `integration-${randomUUID()}`;
const rateKeys = new Set();
import { getPool } from "../lib/postgres.mjs";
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
  birthDate: "1984-05-17",
  lastName: "Automatique",
  email: "verification@example.com",
  phone: "+33 6 00 00 00 00",
  address: "1 rue de Test",
  postalCode: "75001",
  city: "Paris",
  country: "France",
  reason: "Test local uniquement",
  timezone: "Europe/Paris",
  consent: true,
};
const created = [];
const createdBookingIds = new Set(), createdMediaIds = new Set();
const pool = getPool();
const oldTestPost = (await pool.query("SELECT * FROM posts WHERE id='test-local-post'")).rows[0];
const oldQuote = (await pool.query("SELECT * FROM site_content WHERE section_id='quote'")).rows[0];
async function cleanup() {
  await pool.query("DELETE FROM bookings WHERE id=ANY($1::text[])", [[...createdBookingIds]]);
  await pool.query("DELETE FROM site_media WHERE id=ANY($1::uuid[])", [[...createdMediaIds]]);
  if (oldQuote) await pool.query("UPDATE site_content SET content=$1,revision=$2,updated_at=$3 WHERE section_id='quote'", [oldQuote.content,oldQuote.revision,oldQuote.updated_at]);
  else await pool.query("DELETE FROM site_content WHERE section_id='quote'");
  if (!oldTestPost) await pool.query("DELETE FROM posts WHERE id='test-local-post'");
  else await pool.query("UPDATE posts SET title=$1,slug=$2,category=$3,excerpt=$4,body=$5,image=$6,published=$7,updated=$8 WHERE id=$9", [oldTestPost.title,oldTestPost.slug,oldTestPost.category,oldTestPost.excerpt,oldTestPost.body,oldTestPost.image,oldTestPost.published,oldTestPost.updated,oldTestPost.id]);
  await pool.query("INSERT INTO settings(id,value) VALUES('general',$1) ON CONFLICT(id) DO UPDATE SET value=excluded.value", [JSON.stringify(baseline.settings)]);
  await pool.query("DELETE FROM rate_limits WHERE key=ANY($1::text[])", [[...rateKeys]]);
  await pool.end();
}
async function api(path, body, method = "POST", auth = true, csrf = true) {
  rateKeys.add(createHash("sha256").update(testIp + Math.floor(Date.now()/3600000)).digest("hex"));
  const response = await fetch(origin + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-vercel-forwarded-for": testIp,
      ...(auth ? { Cookie: cookie } : {}),
      ...(csrf ? { Origin: origin } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 201 && ["/api/booking","/api/admin/booking"].includes(path)) {
    const result = await response.clone().json();
    if (result.id) createdBookingIds.add(result.id);
  }
  return response;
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
      start,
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
    target = parisTime(date, "14:30");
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
    targets = [parisTime(date, "11:30"), parisTime(date, "16:30")];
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
    const moved = await api(`/api/admin/booking/${booking.id}`, {action: "move", start: parisTime(date, "14:30"), revision: booking.revision}, "PATCH");
    assert.equal(moved.status, 200);
    booking = await moved.json();
    assert.equal(booking.amount, 10550);
    assert.equal(booking.end - booking.start, 90 * 60000);
    const edited = await api(`/api/admin/booking/${booking.id}`, {action: "customer", customer: {...customer, firstName: "=2+2", birthDate: "1983-05-17", city: "Lyon"}, revision: booking.revision}, "PATCH");
    assert.equal(edited.status, 200);
    booking = await edited.json();
    assert.equal(booking.customer.city, "Lyon");
    assert.equal(booking.customer.birthDate, "1983-05-17");
    const csv = await api("/api/admin/export?format=csv", undefined, "GET");
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get("Content-Disposition"), /attachment/);
    const csvText = await csv.text();
    assert(csvText.includes("'=" + "2+2"));
    assert(csvText.includes("Date de naissance"));
    assert(csvText.includes('"17/05/1983"'));
    const backup = await (await api("/api/admin/export", undefined, "GET")).json();
    assert.equal(backup.bookings.find(b => b.id === booking.id).customer.city, "Lyon");
    assert.equal(backup.bookings.find(b => b.id === booking.id).customer.birthDate, "1983-05-17");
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
await test("a single slot or whole day can close and reopen, including a normally closed day", async () => {
  try {
    const settings = structuredClone(baseline.settings);
    settings.exceptions[date] = [{start:"09:30",end:"11:30"},{start:"14:30",end:"16:30"},{start:"16:30",end:"18:30"}];
    assert.equal((await api("/api/admin/settings",settings)).status,200);
    let slots = (await (await api(`/api/availability?date=${date}&service=naturopathie`,undefined,"GET",false)).json()).slots;
    assert(!slots.includes(parisTime(date,"11:30")));
    assert(slots.includes(parisTime(date,"14:30")));
    assert.equal((await api("/api/booking",{service:"naturopathie",start:parisTime(date,"10:00"),customer,expectedAmount:6500,expectedDuration:120})).status,409);
    settings.exceptions[date].push({start:"11:30",end:"13:30"});
    assert.equal((await api("/api/admin/settings",settings)).status,200);
    slots = (await (await api(`/api/availability?date=${date}&service=naturopathie`,undefined,"GET",false)).json()).slots;
    assert(slots.includes(parisTime(date,"11:30")));
    let closed = localDay(Date.now()+4*86400000);
    while(new Date(closed+"T12:00Z").getUTCDay()!==3) closed=localDay(Date.parse(closed+"T12:00Z")+86400000);
    settings.exceptions[closed]=[{start:"09:30",end:"11:30"}];
    assert.equal((await api("/api/admin/settings",settings)).status,200);
    assert.deepEqual((await (await api(`/api/availability?date=${closed}&service=naturopathie`,undefined,"GET",false)).json()).slots,[parisTime(closed,"09:30")]);
    settings.exceptions[closed]=[];
    await api("/api/admin/settings",settings);
    assert.deepEqual((await (await api(`/api/availability?date=${closed}&service=naturopathie`,undefined,"GET",false)).json()).slots,[]);
  } finally { await api("/api/admin/settings",baseline.settings); }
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
await test("birth date is validated and video appointments accept no phone number", async () => {
  const available = await (await api(`/api/availability?date=${date}&service=naturopathie`,undefined,"GET")).json();
  for (const birthDate of [undefined, "", 42, "17/05/1984", "1984-13-01", "1984-02-30", "1900-02-29", "2100-01-01"]) {
    assert.equal((await api("/api/admin/booking", {service:"naturopathie",start:available.slots[0],customer:{...customer,birthDate},expectedAmount:6500,expectedDuration:120})).status,400);
  }
  const response = await api("/api/booking", {service:"naturopathie",start:available.slots[0],customer:{...customer,birthDate:"2000-02-29",phone:""},expectedAmount:6500,expectedDuration:120});
  assert.equal(response.status,201);
  const {id} = await response.json();
  const saved = (await pool.query('SELECT customer FROM bookings WHERE id=$1',[id])).rows[0];
  assert.equal(JSON.parse(saved.customer).birthDate,"2000-02-29");
  assert.equal(JSON.parse(saved.customer).phone,"");
  assert.equal((await api(`/api/admin/booking/${id}`,{action:"cancel",revision:0},"PATCH")).status,200);
});
await test("every consultation reserves two hours; only energetic treatments require a phone", async () => {
  const available = await (await api(`/api/availability?date=${date}&service=naturopathie`,undefined,"GET")).json();
  assert(available.services.every(service => service.duration === 120));
  assert.equal(available.services.find(s=>s.id==="naturopathie").durationLabel,"1 h 15");
  for (const service of available.services) {
    const response = await api("/api/booking", {service:service.id,start:available.slots[0],customer,expectedAmount:service.price*100,expectedDuration:120});
    assert.equal(response.status,201);
    const {id} = await response.json();
    const rows = await pool.query('SELECT start,"end",customer FROM bookings WHERE id=$1',[id]);
    assert.equal(rows.rows[0].end-rows.rows[0].start,120*60000);
    assert.equal(JSON.parse(rows.rows[0].customer).phone,customer.phone);
    assert.equal(JSON.parse(rows.rows[0].customer).birthDate,"1984-05-17");
    assert.equal((await pool.query("SELECT 1 FROM slot_locks WHERE booking_id=$1",[id])).rowCount,8);
    const taken = await (await api(`/api/availability?date=${date}&service=${service.id}`,undefined,"GET")).json();
    assert(!taken.slots.includes(available.slots[0]+105*60000));
    assert(taken.slots.includes(available.slots[0]+120*60000));
    await api(`/api/admin/booking/${id}`,{action:"cancel",revision:0},"PATCH");
  }
  const missingPhone = {...customer}; delete missingPhone.phone;
  assert.equal((await api("/api/admin/booking",{service:"energetique",start,customer:missingPhone})).status,400);
  assert.equal((await api("/api/admin/booking",{service:"premiere",start,customer:{...customer,phone:"incorrect"}})).status,400);
});
await test("section publishing persists, remains escaped and rejects concurrent or anonymous edits", async () => {
  const content = await (await api("/api/site-content",undefined,"GET",false)).json();
  const input = {section:"quote",revision:content.quote.revision,values:{...content.quote.values,first:"Texte de vérification <script>alert(1)</script>"}};
  assert.equal((await api("/api/admin/content",input,"POST",false)).status,403);
  assert.equal((await api("/api/admin/content",input,"POST",true,false)).status,403);
  const response = await api("/api/admin/content",input);
  assert.equal(response.status,200);
  const saved = await response.json();
  assert.equal(saved.revision,input.revision+1);
  assert.equal((await api("/api/admin/content",input)).status,409);
  const publicContent = await (await api("/api/site-content",undefined,"GET",false)).json();
  assert.equal(publicContent.quote.values.first,input.values.first);
  const page = await (await fetch(origin)).text();
  assert(page.includes("Texte de vérification &lt;script&gt;"));
  assert(!page.includes("<script>alert(1)</script>"));
  const unsafe = {section:"portrait",revision:content.portrait.revision,values:{...content.portrait.values,image:"javascript:alert(1)"}};
  assert.equal((await api("/api/admin/content",unsafe)).status,400);
  assert.equal((await api("/api/admin/content",{...input,section:"__proto__"})).status,400);
  await api("/api/admin/content",{section:"quote",revision:saved.revision,values:content.quote.values});
});
await test("uploaded photos persist publicly, reject non-images and require admin rights", async () => {
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1sAAAAASUVORK5CYII=","base64");
  assert.equal((await fetch(origin+"/api/admin/media",{method:"POST",headers:{Origin:origin,"Content-Type":"image/png"},body:bytes})).status,403);
  assert.equal((await fetch(origin+"/api/admin/media",{method:"POST",headers:{Origin:origin,Cookie:cookie,"Content-Type":"image/png"},body:"<html>bad</html>"})).status,400);
  const response = await fetch(origin+"/api/admin/media",{method:"POST",headers:{Origin:origin,Cookie:cookie,"Content-Type":"image/png"},body:bytes});
  assert.equal(response.status,201);
  const {url} = await response.json();
  createdMediaIds.add(url.split("/").at(-1));
  const photo = await fetch(origin+url);
  assert.equal(photo.status,200);
  assert.equal(photo.headers.get("Content-Type"),"image/png");
  assert.equal(photo.headers.get("X-Content-Type-Options"),"nosniff");
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()),bytes);
  const backup = await (await api("/api/admin/export",undefined,"GET")).json();
  assert(backup.content.quote);
  assert(backup.media.some(item=>item.id===url.split("/").at(-1)));
});

await test("signout invalidates the administrative session",async()=>{
  const r = await fetch(origin+"/api/auth/sign-out",{method:"POST",headers:{Origin:origin,Cookie:cookie,"Content-Type":"application/json"},body:"{}"});
  assert.equal(r.status,200);
  assert.equal((await api("/api/admin/data",undefined,"GET")).status,403);
});

await cleanup();
