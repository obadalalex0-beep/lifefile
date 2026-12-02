// Zámok aplikácie na tomto zariadení: PIN (uložený iba ako PBKDF2 odtlačok) a voliteľne biometria (WebAuthn).
// Je to ochrana pred niekým, kto vezme do ruky odomknutý telefón; údaje v databáze chráni prihlásenie a 2FA.
export type LockConfig = { salt: string; hash: string; minutes: number; credId?: string; nativeBio?: boolean };

const KEY = "lf_lock";
const LAST = "lf_last_active";
export const MAX_TRIES = 5;

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b))));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function readLock(): LockConfig | null {
  try {
    const v = localStorage.getItem(KEY);
    return v ? (JSON.parse(v) as LockConfig) : null;
  } catch {
    return null;
  }
}
export function writeLock(c: LockConfig | null) {
  try {
    if (c) localStorage.setItem(KEY, JSON.stringify(c));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event("lf-lock-changed"));
  } catch {}
}
export function touch() {
  try {
    localStorage.setItem(LAST, String(Date.now()));
  } catch {}
}
export function lastActive(): number {
  try {
    return Number(localStorage.getItem(LAST)) || 0;
  } catch {
    return 0;
  }
}

export async function hashPin(pin: string, saltB64?: string) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, key, 256);
  return { salt: b64(salt), hash: b64(bits) };
}

export async function checkPin(pin: string, c: LockConfig) {
  const { hash } = await hashPin(pin, c.salt);
  return hash === c.hash;
}

export async function bioAvailable() {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

export async function bioRegister(userId: string, label: string): Promise<string | null> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "LIFEFILE", id: location.hostname },
      user: { id: new TextEncoder().encode(userId).slice(0, 64), name: label, displayName: label },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;
  return cred ? b64(cred.rawId) : null;
}

export async function bioVerify(credId: string): Promise<boolean> {
  try {
    const res = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: "public-key", id: unb64(credId) }],
        userVerification: "required",
        timeout: 60000,
      },
    });
    return !!res;
  } catch {
    return false;
  }
}
