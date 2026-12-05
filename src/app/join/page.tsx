"use client";
// Prijatie pozvánky do rodiny: /join?t=TOKEN
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMod } from "@/components/record-module";
import { Wordmark } from "@/components/wordmark";

export default function JoinPage() {
  const m = useMod();
  const router = useRouter();
  const [state, setState] = useState<"loading" | "login" | "joining" | "done" | "error">("loading");
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const t = new URLSearchParams(window.location.search).get("t") ?? "";
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        try { localStorage.setItem("lf_invite", t); } catch {}
        return setState("login");
      }
      setState("joining");
      try { localStorage.removeItem("lf_invite"); } catch {}
      const { error } = await supabase.rpc("accept_family_invite", { p_token: t });
      if (error) {
        setErr(error.message.includes("already") ? m.fam.errAlready : m.fam.errInvalid);
        return setState("error");
      }
      setState("done");
      setTimeout(() => router.replace("/family"), 900);
    })();
  }, [m, router]);

  return (
    <main className="wrap">
      <div className="py-2.5"><Wordmark /></div>
      <div className="card">
        <h1 className="h1">{m.fam.joinTitle}</h1>
        {state === "login" && (
          <>
            <p className="text-sm text-mute">{m.fam.joinLogin}</p>
            <Link href="/login" className="pbtn mt-4 block text-center">{m.fam.joinBtn}</Link>
          </>
        )}
        {(state === "loading" || state === "joining") && <p className="text-sm text-mute">{m.fam.joining}</p>}
        {state === "done" && <p className="okmsg">{m.fam.joined}</p>}
        {state === "error" && <p className="err">{err}</p>}
      </div>
    </main>
  );
}
