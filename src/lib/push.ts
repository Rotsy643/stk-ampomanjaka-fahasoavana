import webpush from "web-push";
import { after } from "next/server";
import { db } from "@/lib/db";

// Les types de notification que chaque membre peut activer ou couper
export const CATEGORIES = ["messages", "likes", "comments", "polls", "programmes", "presence", "posts"] as const;
export type Category = (typeof CATEGORIES)[number];
// Valeur tant que le membre n'a rien choisi (les nouvelles publications sont coupées par défaut)
export const DEFAULTS: Record<Category, number> = { messages: 1, likes: 1, comments: 1, polls: 1, programmes: 1, presence: 1, posts: 0 };

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

export const publicKey = () => process.env.VAPID_PUBLIC_KEY || "";

let configured = false;
function configure(): boolean {
  if (configured) return true;
  const pub = publicKey();
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://stk-ampomanjaka-fahasoavana.vercel.app", pub, priv);
  configured = true;
  return true;
}
export const pushConfigured = () => configure();

// Envoie une notification aux appareils des membres indiqués qui ont activé cette catégorie
export async function sendPush(userIds: number[], category: Category, payload: PushPayload): Promise<number> {
  const ids = [...new Set(userIds)].filter(n => Number.isInteger(n));
  if (!ids.length || !configure()) return 0;
  const col = category; // valeur issue de la liste fixe ci-dessus, jamais d'une saisie
  const rows = (await db.prepare(`
    SELECT s.id, s.endpoint, s.p256dh, s.auth FROM push_subscriptions s
    LEFT JOIN push_prefs p ON p.user_id = s.user_id
    WHERE s.user_id IN (${ids.map(() => "?").join(",")}) AND COALESCE(p.${col}, ${DEFAULTS[category]}) = 1
  `).all(...ids)) as { id: number; endpoint: string; p256dh: string; auth: string }[];
  const body = JSON.stringify({ ...payload, url: payload.url || "/" });
  let sent = 0;
  await Promise.allSettled(rows.map(async (r) => {
    try {
      await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, body, { TTL: 86400 });
      sent++;
    } catch (e: unknown) {
      const status = (e as { statusCode?: number }).statusCode;
      // Appareil désinstallé ou autorisation retirée : on oublie cet abonnement
      if (status === 404 || status === 410) await db.prepare("DELETE FROM push_subscriptions WHERE id = ?").run(r.id);
    }
  }));
  return sent;
}

// À utiliser dans les routes : l'envoi se fait après la réponse, sans faire attendre le membre
export function notify(userIds: number[], category: Category, payload: PushPayload) {
  const run = () => sendPush(userIds, category, payload).catch(() => {});
  try {
    after(run);
  } catch {
    void run();
  }
}

export const snippet = (s: string, n = 110) => {
  const t = (s || "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};
