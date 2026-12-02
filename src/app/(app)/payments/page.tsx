import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { getFamilyId } from "@/lib/family";
import { PaymentsView, type PayRow, type TxRow, type Cat } from "./view";

export default async function PaymentsPage() {
  const { user, profile } = await getI18n();
  const supabase = await createClient();
  const familyId = await getFamilyId();
  const [p, tx, c] = await Promise.all([
    supabase.from("payments").select("*").neq("status", "cancelled").order("due_date", { ascending: true }),
    supabase.from("payment_transactions").select("id, payment_id, amount_paid, paid_on").order("paid_on", { ascending: false }),
    supabase.from("categories").select("id, key, names").eq("kind", "payment").order("key"),
  ]);
  return (
    <PaymentsView
      rows={(p.data ?? []) as PayRow[]}
      txs={(tx.data ?? []) as TxRow[]}
      cats={(c.data ?? []) as Cat[]}
      userId={user!.id}
      currency={profile?.currency?.trim() || "EUR"}
      familyId={familyId}
    />
  );
}
