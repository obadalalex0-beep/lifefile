"use client";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMod } from "@/components/record-module";

export type Member = { user_id: string; name: string; email: string; role: string; is_me: boolean; group_name: string };

export function FamilyView({ members }: { members: Member[] }) {
  const m = useMod();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);

  const me = members.find((x) => x.is_me);
  const isAdmin = me?.role === "owner" || me?.role === "admin";

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("create_family", { p_name: name });
    setBusy(false);
    if (error) return setErr(error.message.includes("already") ? m.fam.errAlready : error.message);
    router.refresh();
  }
  async function invite() {
    setBusy(true);
    setErr("");
    const { data, error } = await supabase.rpc("create_family_invite", { p_email: null });
    setBusy(false);
    if (error) return setErr(error.message);
    setLink(`${window.location.origin}/join?t=${data}`);
  }
  async function copy() {
    await navigator.clipboard.writeText(link);
    setMsg(m.fam.copied);
  }
  async function share() {
    if (navigator.share) await navigator.share({ title: "LIFEFILE", text: m.fam.shareText, url: link }).catch(() => {});
    else copy();
  }
  async function remove(uid: string) {
    setBusy(true);
    const { error } = await supabase.rpc("remove_family_member", { p_user: uid });
    setBusy(false);
    setConfirm(null);
    if (error) return setErr(error.message);
    router.refresh();
  }
  async function leave() {
    setBusy(true);
    const { error } = await supabase.rpc("leave_family");
    setBusy(false);
    setConfirm(null);
    if (error) return setErr(error.message);
    router.refresh();
  }

  if (!me) {
    return (
      <>
        <h1 className="h1">{m.fam.title}</h1>
        <p className="text-sm text-mute">{m.fam.intro}</p>
        {err && <p className="err" style={{ marginTop: 12 }}>{err}</p>}
        <form className="card" onSubmit={create}>
          <input className="fld" placeholder={m.fam.name} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="pbtn" disabled={busy}>{busy ? "…" : m.fam.create}</button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1 className="h1">{me.group_name}</h1>
      <p className="text-sm text-mute">{m.fam.intro}</p>
      {err && <p className="err" style={{ marginTop: 12 }}>{err}</p>}

      <div className="card">
        <h2 className="h2">{m.fam.members}</h2>
        {members.map((x) => (
          <div key={x.user_id} className="row">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-[15px] font-bold" style={{ background: "var(--soft)" }}>
              {x.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium">{x.name}{x.is_me ? ` (${m.fam.you})` : ""}</div>
              <div className="truncate text-xs text-mute">{x.role === "owner" ? m.fam.owner : m.fam.member} · {x.email}</div>
            </div>
            {isAdmin && !x.is_me && x.role !== "owner" && (
              confirm === x.user_id ? (
                <button type="button" className="text-sm font-semibold text-bad" disabled={busy} onClick={() => remove(x.user_id)}>{m.fam.confirm}</button>
              ) : (
                <button type="button" className="text-sm text-mute underline" onClick={() => setConfirm(x.user_id)}>{m.fam.remove}</button>
              )
            )}
          </div>
        ))}
      </div>

      {isAdmin && (
        <div className="card">
          <h2 className="h2">{m.fam.invite}</h2>
          <p className="mb-2 text-[13px] text-mute">{m.fam.inviteHint}</p>
          {!link ? (
            <button type="button" className="pbtn" disabled={busy} onClick={invite}>{busy ? "…" : m.fam.invite}</button>
          ) : (
            <>
              <p className="text-sm">{m.fam.inviteReady}</p>
              <input className="fld" style={{ marginTop: 8 }} readOnly value={link} onFocus={(e) => e.target.select()} />
              <div className="flex gap-2">
                <button type="button" className="pbtn" onClick={share}>{m.fam.share}</button>
                <button type="button" className="obtn" style={{ marginTop: 4 }} onClick={copy}>{m.fam.copy}</button>
              </div>
              {msg && <p className="okmsg" style={{ marginTop: 8 }}>{msg}</p>}
            </>
          )}
        </div>
      )}

      <div className="mt-4">
        {confirm === "leave" ? (
          <>
            <p className="note">{me.role === "owner" ? m.fam.cancelWarn : m.fam.leaveWarn}</p>
            <button type="button" className="obtn text-bad" disabled={busy} onClick={leave}>{m.fam.confirm}</button>
          </>
        ) : (
          <button type="button" className="obtn text-bad" onClick={() => setConfirm("leave")}>{me.role === "owner" ? m.fam.cancel : m.fam.leave}</button>
        )}
      </div>
    </>
  );
}
