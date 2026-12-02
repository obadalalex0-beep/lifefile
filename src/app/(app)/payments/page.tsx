import { getI18n } from "@/i18n/server";

export default async function Page() {
  const { dict: t } = await getI18n();
  return (
    <div className="card">
      <h1 className="h1">{t.soon.title}</h1>
      <p className="text-sm text-mute">{t.soon.body}</p>
    </div>
  );
}
