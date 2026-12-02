import { createClient } from "@/lib/supabase/server";

// ID rodiny prihláseného používateľa alebo null
export async function getFamilyId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_family");
  return (data as string | null) ?? null;
}
