import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { DocumentsView, type CatRow, type DocRow } from "./documents-view";

export default async function DocumentsPage() {
  const { user } = await getI18n();
  const supabase = await createClient();
  const [docs, cats] = await Promise.all([
    supabase
      .from("documents")
      .select("id, title, category_id, issued_on, expires_on, storage_path, mime_type, size_bytes, note, created_at, entity_type, entity_id")
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("id, key, names").eq("kind", "document").order("key"),
  ]);
  const docRows: DocRow[] = docs.data ?? [];
  const catRows: CatRow[] = cats.data ?? [];
  return <DocumentsView userId={user!.id} docs={docRows} cats={catRows} />;
}
