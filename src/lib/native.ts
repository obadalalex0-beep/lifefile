// Natívne funkcie, keď LIFEFILE beží v mobilnej aplikácii (Capacitor). Na webe sa nič z toho nepoužije.
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export const isNative = () => typeof window !== "undefined" && Capacitor.isNativePlatform();
export const platform = () => (typeof window !== "undefined" ? Capacitor.getPlatform() : "web");

type BioPlugin = {
  isAvailable(): Promise<{ isAvailable: boolean; biometryType?: number }>;
  verifyIdentity(o: { reason?: string; title?: string; subtitle?: string; negativeButtonText?: string; useFallback?: boolean }): Promise<void>;
};
type PushPlugin = {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  register(): Promise<void>;
  unregister(): Promise<void>;
  addListener(ev: "registration", cb: (t: { value: string }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "registrationError", cb: (e: { error: string }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "pushNotificationActionPerformed", cb: (a: { notification: { data?: Record<string, string> } }) => void): Promise<PluginListenerHandle>;
};

const Bio = registerPlugin<BioPlugin>("NativeBiometric");
const Push = registerPlugin<PushPlugin>("PushNotifications");

export async function nativeBioAvailable() {
  if (!isNative()) return false;
  try {
    return (await Bio.isAvailable()).isAvailable;
  } catch {
    return false;
  }
}

export async function nativeBioVerify(reason: string) {
  try {
    await Bio.verifyIdentity({ reason, title: "LIFEFILE", subtitle: reason, negativeButtonText: "PIN", useFallback: false });
    return true;
  } catch {
    return false;
  }
}

// Zaregistruje telefón na upozornenia a vráti token (FCM / APNs cez Firebase), alebo chybu
export async function nativePushRegister(): Promise<{ token?: string; error?: string }> {
  try {
    let perm = await Push.checkPermissions();
    if (perm.receive !== "granted") perm = await Push.requestPermissions();
    if (perm.receive !== "granted") return { error: "denied" };
    return await new Promise((resolve) => {
      const done = (r: { token?: string; error?: string }) => {
        a.then((h) => h.remove());
        b.then((h) => h.remove());
        resolve(r);
      };
      const a = Push.addListener("registration", (t) => done({ token: t.value }));
      const b = Push.addListener("registrationError", (e) => done({ error: e.error }));
      Push.register().catch((e) => done({ error: String(e?.message ?? e) }));
      setTimeout(() => done({ error: "timeout" }), 15000);
    });
  } catch (e) {
    return { error: String((e as Error)?.message ?? e) };
  }
}

// Klik na upozornenie otvorí správnu stránku v aplikácii
export function listenPushTaps(go: (url: string) => void) {
  if (!isNative()) return;
  Push.addListener("pushNotificationActionPerformed", (a) => {
    const url = a.notification.data?.url;
    if (url && url.startsWith("/")) go(url);
  }).catch(() => {});
}
