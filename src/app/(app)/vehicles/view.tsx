"use client";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/dates";
import { todayStr } from "@/lib/recurrence";
import { DuePill, RecordModule, useMod, type ModuleConfig, type Row } from "@/components/record-module";

export type TaskRow = {
  id: string;
  vehicle_id: string;
  kind: string;
  title: string | null;
  due_date: string;
  completed_at: string | null;
  notifications_enabled: boolean;
};

function Tasks({ vehicle, tasks, userId }: { vehicle: Row; tasks: TaskRow[]; userId: string }) {
  const vehicleId = vehicle.id;
  const m = useMod();
  const { lang, t } = useI18n();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState("stk");
  const [due, setDue] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const kinds = m.veh.kind as Record<string, string>;
  const open = tasks.filter((x) => !x.completed_at).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const done = tasks.filter((x) => x.completed_at).sort((a, b) => b.due_date.localeCompare(a.due_date)).slice(0, 5);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!due) return setErr(m.g.required);
    setBusy(true);
    const { error } = await supabase.from("vehicle_maintenance").insert({ vehicle_id: vehicleId, owner_id: userId, kind, due_date: due, title: title.trim() || null, visibility: vehicle.visibility ?? "private", family_group_id: vehicle.family_group_id ?? null });
    setBusy(false);
    if (error) return setErr(error.message);
    setAdding(false);
    setDue("");
    setTitle("");
    setErr("");
    router.refresh();
  }
  async function upd(id: string, p: Record<string, unknown>) {
    await supabase.from("vehicle_maintenance").update(p).eq("id", id);
    router.refresh();
  }
  async function del(id: string) {
    await supabase.from("vehicle_maintenance").delete().eq("id", id);
    router.refresh();
  }

  return (
    <div className="mt-3 rounded-xl p-3" style={{ border: "1px solid var(--line)" }}>
      <div className="flex items-center justify-between">
        <div className="h2" style={{ marginBottom: 0 }}>{m.veh.tasks}</div>
        <button type="button" className="text-sm font-semibold" onClick={() => setAdding(!adding)}>{adding ? t.common.cancel : `+ ${m.veh.addTask}`}</button>
      </div>
      {adding && (
        <form onSubmit={add} className="mt-2" noValidate>
          <select className="fld" value={kind} onChange={(e) => setKind(e.target.value)} aria-label={m.veh.fKind}>
            {Object.entries(kinds).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <div className="lbl" style={{ marginTop: 0 }}>{m.veh.fDue} *</div>
          <input className="fld" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <input className="fld" placeholder={m.veh.fTitle} value={title} onChange={(e) => setTitle(e.target.value)} />
          {err && <p className="err">{err}</p>}
          <button className="pbtn" disabled={busy}>{busy ? "…" : t.common.save}</button>
        </form>
      )}
      {open.length === 0 && !adding && <p className="note">{m.veh.noTasks}</p>}
      {open.map((x) => (
        <div key={x.id} className="row">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-medium">{kinds[x.kind] ?? x.kind}{x.title ? ` · ${x.title}` : ""}</div>
            <div className="text-xs text-mute">{formatDate(x.due_date, LOCALES[lang])}</div>
          </div>
          <DuePill date={x.due_date} />
          <button type="button" className="obtn" style={{ width: "auto", marginTop: 0, padding: "6px 10px" }} onClick={() => upd(x.id, { completed_at: todayStr() })}>{m.veh.done}</button>
        </div>
      ))}
      {done.map((x) => (
        <div key={x.id} className="row text-mute">
          <div className="min-w-0 flex-1 text-[13px]">
            <span className="line-through">{kinds[x.kind] ?? x.kind}</span> · {fmt(m.veh.doneOn, { d: formatDate(x.completed_at!, LOCALES[lang]) })}
          </div>
          <button type="button" className="text-xs underline" onClick={() => upd(x.id, { completed_at: null })}>{m.veh.reopen}</button>
          <button type="button" className="text-xs text-bad underline" onClick={() => del(x.id)}>{m.g.delete}</button>
        </div>
      ))}
    </div>
  );
}

export function VehiclesView({ rows, tasks, userId, currency, familyId }: { rows: Row[]; tasks: TaskRow[]; userId: string; currency: string; familyId: string | null }) {
  const m = useMod();
  const kinds = m.veh.kind as Record<string, string>;
  const fuel = Object.entries(m.veh.fuel).map(([v, l]) => ({ v, l }));
  const nextTask = (id: string) =>
    tasks.filter((x) => x.vehicle_id === id && !x.completed_at).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const cfg: ModuleConfig = {
    attach: "vehicle",
    kind: "vehicles",
    table: "vehicles",
    title: m.veh.title,
    addLabel: m.veh.add,
    empty: m.veh.empty,
    defaults: {},
    fields: [
      { key: "make", label: m.veh.fMake, type: "text", required: true },
      { key: "model", label: m.veh.fModel, type: "text" },
      { key: "plate", label: m.veh.fPlate, type: "text" },
      { key: "year", label: m.veh.fYear, type: "number" },
      { key: "fuel_type", label: m.veh.fFuel, type: "select", options: fuel },
      { key: "first_registration", label: m.veh.fFirstReg, type: "date" },
      { key: "vin", label: m.veh.fVin, type: "text" },
      { key: "note", label: m.g.note, type: "textarea" },
    ],
    rowTitle: (r) => [r.make, r.model].filter(Boolean).join(" "),
    rowSub: (r) => {
      const n = nextTask(r.id);
      return [r.plate, n ? kinds[n.kind] : ""].filter(Boolean).join(" · ");
    },
    pill: (r) => ({ date: nextTask(r.id)?.due_date ?? null }),
    detail: (r) => <Tasks vehicle={r} tasks={tasks.filter((x) => x.vehicle_id === r.id)} userId={userId} />,
  };
  return <RecordModule cfg={cfg} rows={rows} userId={userId} currency={currency} familyId={familyId} />;
}
