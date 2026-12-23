// Fonctions côté navigateur pour les notifications du téléphone
const JSON_HEADERS = { "Content-Type": "application/json" };

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

function keyToBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

const sameKey = (a: ArrayBuffer | null, b: Uint8Array) => {
  if (!a || a.byteLength !== b.length) return false;
  const x = new Uint8Array(a);
  return b.every((v, i) => v === x[i]);
};

export type SubscribeResult = "ok" | "denied" | "unsupported" | "server" | "error";

// Active les notifications sur cet appareil. Avec prompt = false, on ne redemande jamais l'autorisation
// (utilisé pour remettre l'abonnement à jour en silence quand elle est déjà accordée).
export async function subscribeDevice(prompt = true): Promise<SubscribeResult> {
  if (!pushSupported()) return "unsupported";
  try {
    const info = await fetch("/api/push").then(r => (r.ok ? r.json() : null));
    if (!info?.enabled || !info.publicKey) return "server";
    let perm = Notification.permission;
    if (perm === "default" && prompt) perm = await Notification.requestPermission();
    if (perm !== "granted") return perm === "denied" ? "denied" : "error";
    await navigator.serviceWorker.register("/sw.js");
    const reg = await navigator.serviceWorker.ready;
    const key = keyToBytes(info.publicKey);
    let sub = await reg.pushManager.getSubscription();
    // Si les clés du site ont changé, l'ancien abonnement ne marche plus : on le refait
    if (sub && !sameKey(sub.options.applicationServerKey, key)) {
      await sub.unsubscribe();
      sub = null;
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource });
    const res = await fetch("/api/push", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ subscription: sub.toJSON() }) });
    return res.ok ? "ok" : "error";
  } catch {
    return "error";
  }
}

export async function currentEndpoint(): Promise<string | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return sub?.endpoint ?? null;
}

// Désactive les notifications sur cet appareil
export async function unsubscribeDevice() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (!sub) return;
  await fetch("/api/push", { method: "DELETE", headers: JSON_HEADERS, body: JSON.stringify({ endpoint: sub.endpoint }) });
  await sub.unsubscribe();
}

// À la déconnexion : l'appareil n'est plus rattaché à ce membre (il le sera de nouveau à la prochaine connexion)
export async function forgetThisDevice() {
  try {
    const endpoint = await currentEndpoint();
    if (endpoint) await fetch("/api/push", { method: "DELETE", headers: JSON_HEADERS, body: JSON.stringify({ endpoint }) });
  } catch {}
}
