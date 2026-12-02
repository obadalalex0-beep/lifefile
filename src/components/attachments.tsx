"use client";
// Prílohy k položke (poistenie, vec, auto, platba, predplatné): odfotenie alebo nahratie súboru.
// Súbor sa uloží do modulu Dokumenty a prepojí s položkou (documents.entity_type / entity_id).
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { useMod } from "./record-module";
import { Icon } from "./kind";

export type AttachKind = "payment" | "subscription" | "insurance" | "vehicle" | "warranty";
type Doc = { id: string; title: string; storage_path: string; mime_type: string | null; size_bytes: number | null };

const MAX = 10 * 1024 * 1024;
const CAT_FOR: Partial<Record<AttachKind, string>> = { insurance: "contract", vehicle: "vehicle" };

const safe = (n: string) => n.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80) || "file";

export function Attachments({ kind, entityId, userId, itemTitle }: { kind: AttachKind; entityId: string; userId: string; itemTitle: string }) {
  const m = useMod();
  const { t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const input = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase
      .from("documents")
      .select("id, title, storage_path, mime_type, size_bytes")
      .eq("entity_type", kind)
      .eq("entity_id", entityId)
      .order("created_at");
    setDocs(data ?? []);
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId]);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    let catId: string | null = null;
    const ck = CAT_FOR[kind];
    if (ck) {
      const { data } = await supabase.from("categories").select("id").eq("kind", "document").eq("key", ck).limit(1).maybeSingle();
      catId = data?.id ?? null;
    }
    for (const f of Array.from(files)) {
      if (f.size > MAX) {
        setErr(t.docs.errBig);
        continue;
      }
      const path = `${userId}/${crypto.randomUUID()}-${safe(f.name)}`;
      const up = await supabase.storage.from("documents").upload(path, f, { contentType: f.type || undefined, upsert: false });
      if (up.error) {
        setErr(t.docs.errUpload);
        continue;
      }
      const base = f.name.replace(/\.[^.]+$/, "");
      const title = /^(image|img|photo|scan|IMG)[-_ ]?\d*/i.test(base) || base.length < 3 ? `${itemTitle} – ${m.att.title.toLowerCase()}` : base;
      const { error } = await supabase.from("documents").insert({
        owner_id: userId,
        title,
        category_id: catId,
        storage_path: path,
        mime_type: f.type || null,
        size_bytes: f.size,
        entity_type: kind,
        entity_id: entityId,
      });
      if (error) {
        await supabase.storage.from("documents").remove([path]);
        setErr(error.message);
      }
    }
    if (input.current) input.current.value = "";
    setBusy(false);
    load();
  }

  async function open(d: Doc) {
    const { data, error } = await supabase.storage.from("documents").createSignedUrl(d.storage_path, 120);
    if (error || !data?.signedUrl) return setErr(t.docs.errOpen);
    window.open(data.signedUrl, "_blank", "noopener");
  }

  async function remove(d: Doc) {
    setBusy(true);
    const { error } = await supabase.from("documents").delete().eq("id", d.id);
    if (!error) await supabase.storage.from("documents").remove([d.storage_path]);
    setBusy(false);
    setConfirm(null);
    load();
  }

  return (
    <div className="mt-3 rounded-xl p-3" style={{ border: "1px solid var(--line)" }}>
      <div className="h2" style={{ marginBottom: 6 }}>{m.att.title}</div>
      {err && <p className="err">{err}</p>}
      {docs?.length === 0 && <p className="mb-2 text-[13px] text-mute">{m.att.none}</p>}
      {docs?.map((d) => (
        <div key={d.id} className="flex items-center gap-2 py-1.5">
          <span className="text-mute">
            <Icon d={d.mime_type?.startsWith("image/") ? "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01" : "M7 3h7l5 5v13H7zM14 3v5h5"} size={18} />
          </span>
          <button type="button" className="min-w-0 flex-1 truncate text-left text-[14px] underline" onClick={() => open(d)}>{d.title}</button>
          {confirm === d.id ? (
            <button type="button" className="text-xs font-semibold text-bad" disabled={busy} onClick={() => remove(d)}>{m.att.removeYes}</button>
          ) : (
            <button type="button" className="text-xs text-mute underline" onClick={() => setConfirm(d.id)}>{m.att.remove}</button>
          )}
        </div>
      ))}
      <button type="button" className="obtn" disabled={busy} onClick={() => input.current?.click()}>
        <Icon d="M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" size={18} />
        {busy ? m.att.uploading : m.att.add}
      </button>
      <input ref={input} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => add(e.target.files)} />
    </div>
  );
}
