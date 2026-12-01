import { cache } from "react";
import { z } from "zod";
import { getPool } from "./postgres.mjs";
import { CONTENT_SECTIONS, defaultContent, validImagePath, type SiteContent } from "./site-content";
import { HttpError } from "./server";

export const getSiteContent = cache(async (): Promise<SiteContent> => {
  const content = defaultContent();
  const { rows } = await getPool().query("SELECT section_id, content, revision FROM site_content");
  for (const row of rows) {
    if (!Object.hasOwn(CONTENT_SECTIONS, row.section_id)) continue;
    content[row.section_id] = { revision: row.revision, values: { ...content[row.section_id].values, ...row.content } };
  }
  return content;
});
export const contentSchema = z.object({ section: z.string().max(80), revision: z.number().int().nonnegative(), values: z.record(z.string().max(160), z.string().max(12000)) });
export async function saveContent(input: z.infer<typeof contentSchema>) {
  if (!Object.hasOwn(CONTENT_SECTIONS, input.section)) throw new HttpError(400, "Section inconnue.");
  const fields = CONTENT_SECTIONS[input.section].fields;
  if (Object.keys(input.values).length !== Object.keys(fields).length) throw new HttpError(400, "La section est incomplète.");
  for (const [key, value] of Object.entries(input.values)) {
    if (!Object.hasOwn(fields, key)) throw new HttpError(400, "Champ inconnu.");
    const field = fields[key];
    if ((field.type === "text" && value.length > 1500) || (field.type === "image" && !validImagePath(value)) || (field.type === "choice" && !field.options?.some((o) => o.value === value))) throw new HttpError(400, `Vérifiez le champ « ${field.label} ».`);
    if (field.type === "image" && value.startsWith("/api/media/") && !(await getPool().query("SELECT 1 FROM site_media WHERE id=$1", [value.split("/").at(-1)])).rowCount) throw new HttpError(400, "Cette photographie est introuvable. Importez-la à nouveau.");
  }
  const { rows } = input.revision === 0
    ? await getPool().query("INSERT INTO site_content(section_id,content) VALUES($1,$2::jsonb) ON CONFLICT(section_id) DO NOTHING RETURNING revision", [input.section, JSON.stringify(input.values)])
    : await getPool().query("UPDATE site_content SET content=$1::jsonb,revision=revision+1,updated_at=now() WHERE section_id=$2 AND revision=$3 RETURNING revision", [JSON.stringify(input.values), input.section, input.revision]);
  if (!rows.length) throw new HttpError(409, "Cette section a été modifiée dans une autre fenêtre. Fermez l’éditeur et rechargez la page avant de réessayer.");
  return { values: input.values, revision: rows[0].revision };
}
export async function uploadMedia(request: Request) {
  const max = 3 * 1024 * 1024;
  if (Number(request.headers.get("content-length")) > max) throw new HttpError(413, "Choisissez une image de moins de 3 Mo.");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "Choisissez une photographie.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) { await reader.cancel(); throw new HttpError(413, "Choisissez une image de moins de 3 Mo."); }
    chunks.push(value);
  }
  const data = Buffer.concat(chunks);
  const mime = data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "image/jpeg"
    : data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "image/png"
    : data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP" ? "image/webp" : null;
  if (!mime || mime !== request.headers.get("content-type")) throw new HttpError(400, "Utilisez une photographie JPG, PNG ou WebP.");
  const id = crypto.randomUUID();
  await getPool().query("INSERT INTO site_media(id,mime,data) VALUES($1,$2,$3)", [id, mime, data]);
  return { url: `/api/media/${id}` };
}
export async function readMedia(id: string) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) throw new HttpError(404, "Image introuvable.");
  const { rows } = await getPool().query("SELECT mime,data FROM site_media WHERE id=$1", [id]);
  if (!rows.length) throw new HttpError(404, "Image introuvable.");
  return new Response(new Uint8Array(rows[0].data), { headers: { "Content-Type": rows[0].mime, "Content-Length": String(rows[0].data.length), "Cache-Control": "public,max-age=31536000,immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" } });
}
export async function exportSiteContent() {
  const media = await getPool().query("SELECT id,mime,encode(data,'base64') AS data FROM site_media ORDER BY created_at");
  return { content: await getSiteContent(), media: media.rows };
}
