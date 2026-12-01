"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pencil, X, Check, ImagePlus } from "lucide-react";
import { CONTENT_SECTIONS, contentValue, type SiteContent } from "@/lib/site-content";
const ContentContext = createContext<SiteContent>({});
export const useSiteContent = () => useContext(ContentContext);
export function Text({ section, field }: { section: string; field: string }) {
  return <span className="cms-text" data-cms-field={field}>{contentValue(useSiteContent(), section, field)}</span>;
}
export function ContentImage({ section, field = "image", altField = "alt", ...props }: { section: string; field?: string; altField?: string } & ImgHTMLAttributes<HTMLImageElement>) {
  const content = useSiteContent();
  return <img {...props} src={contentValue(content, section, field)} alt={props.alt ?? contentValue(content, section, altField)} data-cms-field={field} />;
}
export function PortraitFrame({ children }: { children: ReactNode }) {
  return <div className={`welcome-portrait-frame frame-${contentValue(useSiteContent(), "portrait", "frame")}`}>{children}</div>;
}
export async function uploadPhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choisissez une photographie JPG, PNG ou WebP.");
  if (file.size > 20 * 1024 * 1024) throw new Error("Choisissez une photographie de moins de 20 Mo.");
  const bitmap = await createImageBitmap(file);
  let blob: Blob;
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Cette photographie n’a pas pu être préparée.")), "image/webp", 0.88));
  } finally { bitmap.close(); }
  if (blob.size > 3 * 1024 * 1024) throw new Error("Cette photographie reste trop volumineuse. Choisissez une image plus petite.");
  const response = await fetch("/api/admin/media", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "L’import de la photographie a échoué.");
  return result.url;
}
export function PhotoPicker({ value, onChange, label = "Photographie", onBusy }: { value: string; onChange: (value: string) => void; label?: string; onBusy?: (busy: boolean) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <div className="cms-photo-picker">
    <span>{label}</span>
    <img src={value} alt="Photographie sélectionnée" />
    <label className="button outline small"><ImagePlus size={16} />{busy ? "Import en cours…" : "Changer la photo"}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} aria-label={`Changer la photo : ${label}`} onChange={async (event) => {
        const input = event.currentTarget, file = input.files?.[0];
        if (!file) return;
        setBusy(true); onBusy?.(true); setError("");
        try { onChange(await uploadPhoto(file)); } catch (e) { setError(e instanceof Error ? e.message : "L’import a échoué."); }
        finally { setBusy(false); onBusy?.(false); input.value = ""; }
      }} />
    </label>
    <small>JPG, PNG ou WebP. La photo est adaptée automatiquement au site.</small>
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}
export default function SiteEditor({ initial, canEdit, children }: { initial: SiteContent; canEdit: boolean; children: ReactNode }) {
  const path = usePathname(), router = useRouter(), search = useSearchParams();
  const [published, setPublished] = useState<SiteContent>({});
  const saved = Object.fromEntries(Object.entries(initial).map(([id, value]) => [id, (published[id]?.revision ?? 0) > value.revision ? published[id] : value]));
  const editing = canEdit && search.get("edit") === "1";
  const [section, setSection] = useState<string | null>(null), [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);
  const panel = useRef<HTMLDivElement>(null), titleRef = useRef<HTMLHeadingElement>(null), previousFocus = useRef<HTMLElement | null>(null);
  const onPublicPage = !path.startsWith("/admin");
  const dirty = section ? JSON.stringify(draft) !== JSON.stringify(saved[section].values) : false;
  const visible = section ? { ...saved, [section]: { ...saved[section], values: draft } } : saved;
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, [dirty]);
  function close() {
    if (busy || uploading) return;
    if (dirty && !window.confirm("Abandonner les modifications non publiées de cette section ?")) return;
    setSection(null); setPreview(false); setError(""); previousFocus.current?.focus();
  }
  const open = useCallback((id: string) => {
    if (!Object.hasOwn(CONTENT_SECTIONS, id) || section) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    setDraft({ ...saved[id].values }); setSection(id); setError(""); setMessage(""); setPreview(false);
  }, [saved, section, setDraft, setSection, setError, setMessage, setPreview]);
  useEffect(() => {
    document.documentElement.classList.toggle("cms-editing", canEdit && editing && onPublicPage);
    if (!canEdit || !editing || !onPublicPage) return () => document.documentElement.classList.remove("cms-editing");
    const click = (event: MouseEvent) => {
      const target = event.target as Element;
      if (target.closest("[data-cms-controls]")) return;
      const post = target.closest<HTMLElement>("[data-cms-post]");
      const editable = target.closest<HTMLElement>("[data-cms-section]");
      if (post) { event.preventDefault(); event.stopPropagation(); if (!section) router.push(`/admin?article=${encodeURIComponent(post.dataset.cmsPost!)}`); }
      else if (editable) { event.preventDefault(); event.stopPropagation(); open(editable.dataset.cmsSection!); }
    };
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("click", click, true); document.documentElement.classList.remove("cms-editing"); };
  }, [canEdit, editing, onPublicPage, open, router, section]);
  useEffect(() => { if (section && !preview) titleRef.current?.focus(); }, [section, preview]);
  const available = Object.entries(CONTENT_SECTIONS).filter(([, s]) => s.page === path || s.page === "*");
  function toggle() {
    const next = !editing;
    const url = new URL(location.href);
    if (next) url.searchParams.set("edit", "1"); else url.searchParams.delete("edit");
    router.replace(url.pathname + url.search, { scroll: false });
  }
  return <ContentContext.Provider value={visible}>
    {children}
    {canEdit && onPublicPage && <div className="cms-toolbar" data-cms-controls>
      {!section ? <>
        <button className="button small" onClick={toggle}><Pencil size={16} />{editing ? "Terminer l’édition" : "Modifier le site"}</button>
        {editing && <>
          <span>Cliquez sur une section pour la modifier.</span>
          <label className="sr-only" htmlFor="cms-section-select">Choisir une section à modifier</label>
          <select id="cms-section-select" value="" onChange={(e) => open(e.target.value)}><option value="">Choisir une section…</option>{available.map(([id, s]) => <option value={id} key={id}>{s.label}</option>)}</select>
          <label className="sr-only" htmlFor="cms-page-select">Changer de page</label>
          <select id="cms-page-select" value={path} onChange={(e) => router.push(`${e.target.value}?edit=1`)}>
            {[['/', 'Accueil'],['/a-propos','À propos'],['/consultations','Accompagnements'],['/rendez-vous','Réservation'],['/blog','Journal'],['/confidentialite','Informations pratiques']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </>}
        <a href="/admin">Administration</a>
      </> : preview ? <><span>Aperçu privé · rien n’est encore publié.</span><button className="button small" onClick={() => setPreview(false)}>Revenir aux modifications</button></> : <span>Vos modifications restent privées jusqu’à la publication.</span>}
      {message && <span role="status" className="cms-success"><Check size={16} />{message}</span>}
    </div>}
    {section && !preview && <div className="cms-editor-scrim" data-cms-controls>
      <div ref={panel} className="cms-panel" role="dialog" aria-modal="true" aria-labelledby="cms-panel-title" onKeyDown={(event) => {
        if (event.key === "Escape") { event.preventDefault(); close(); }
        if (event.key !== "Tab") return;
        const items = [...(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled])') || [])];
        const first = items[0], last = items.at(-1);
        if (event.shiftKey && (document.activeElement === first || document.activeElement === titleRef.current)) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}>
        <header><div><span>Modifier cette section</span><h2 id="cms-panel-title" ref={titleRef} tabIndex={-1}>{CONTENT_SECTIONS[section].label}</h2></div><button className="icon-button" aria-label="Fermer l’éditeur" onClick={close} disabled={busy || uploading}><X /></button></header>
        <form onSubmit={async (event) => {
          event.preventDefault(); if (busy || uploading) return; setBusy(true); setError("");
          try {
            const response = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section, revision: saved[section].revision, values: draft }) });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "La publication a échoué.");
            setPublished((current) => ({ ...current, [section]: result })); setSection(null); setMessage("La section est publiée."); router.refresh(); previousFocus.current?.focus();
          } catch (e) { setError(e instanceof Error ? e.message : "La publication a échoué. Vos modifications restent dans l’éditeur."); }
          finally { setBusy(false); }
        }}>
          <div className="cms-fields">
            {section.startsWith("service-") && <p className="notice">Les tarifs, durées et disponibilités se règlent dans <a href="/admin?tab=tariffs">Consultations & tarifs</a>.</p>}
            {Object.entries(CONTENT_SECTIONS[section].fields).map(([key, field]) => field.type === "image" ?
              <PhotoPicker key={key} label={field.label} value={draft[key]} onBusy={setUploading} onChange={(value) => setDraft((current) => ({ ...current, [key]: value }))} /> :
              <label key={key}>{field.label}{field.type === "choice" ? <select value={draft[key]} disabled={busy} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}>{field.options?.map((o) => <option value={o.value} key={o.value}>{o.label}</option>)}</select> :
              <textarea rows={field.type === "long" ? 5 : 2} maxLength={field.type === "long" ? 12000 : 1500} value={draft[key]} disabled={busy} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />}</label>)}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <footer><button className="button" disabled={busy || uploading || !dirty}>{busy ? "Publication…" : "Publier les modifications"}</button><button type="button" className="button outline" disabled={busy || uploading} onClick={() => setPreview(true)}>Voir l’aperçu</button><button type="button" className="text-link plain-button" disabled={busy || uploading} onClick={close}>Annuler</button></footer>
        </form>
      </div>
    </div>}
  </ContentContext.Provider>;
}
