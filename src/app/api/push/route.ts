import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { CATEGORIES, DEFAULTS, publicKey, pushConfigured } from "@/lib/push";

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

async function loadPrefs(userId: number) {
  const row = (await db.prepare("SELECT * FROM push_prefs WHERE user_id = ?").get(userId)) as Record<string, number> | undefined;
  const prefs: Record<string, boolean> = {};
  for (const c of CATEGORIES) prefs[c] = (row ? row[c] : DEFAULTS[c]) === 1;
  return prefs;
}

// État des notifications : le serveur est-il configuré, clé publique, choix du membre, nombre d'appareils
export async function GET() {
  return withUser(async (user) => {
    const devices = (await db.prepare("SELECT COUNT(*) as n FROM push_subscriptions WHERE user_id = ?").get(user.id)) as { n: number };
    return NextResponse.json({
      enabled: pushConfigured(), publicKey: publicKey(), prefs: await loadPrefs(user.id), devices: Number(devices?.n ?? 0),
    });
  });
}

// Enregistre (ou rattache à ce membre) l'appareil qui vient d'autoriser les notifications
export async function POST(req: Request) {
  return withUser(async (user) => {
    const { subscription } = await req.json();
    const endpoint = String(subscription?.endpoint || "");
    const p256dh = String(subscription?.keys?.p256dh || "");
    const auth = String(subscription?.keys?.auth || "");
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !B64URL.test(p256dh) || !B64URL.test(auth)) {
      return NextResponse.json({ error: "Abonnement invalide" }, { status: 400 });
    }
    await db.prepare(`
      INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth
    `).run(user.id, endpoint, p256dh, auth);
    return NextResponse.json({ ok: true });
  });
}

// Retire un appareil (désactivation ou déconnexion)
export async function DELETE(req: Request) {
  return withUser(async (user) => {
    const { endpoint } = await req.json().catch(() => ({ endpoint: "" }));
    if (endpoint) await db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?").run(String(endpoint), user.id);
    return NextResponse.json({ ok: true });
  });
}

// Choix des types de notification
export async function PATCH(req: Request) {
  return withUser(async (user) => {
    const { prefs } = await req.json();
    const current = await loadPrefs(user.id);
    for (const c of CATEGORIES) if (prefs && typeof prefs[c] === "boolean") current[c] = prefs[c];
    await db.prepare(`
      INSERT INTO push_prefs (user_id, messages, likes, comments, polls, programmes, presence, posts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET messages = excluded.messages, likes = excluded.likes, comments = excluded.comments,
        polls = excluded.polls, programmes = excluded.programmes, presence = excluded.presence, posts = excluded.posts
    `).run(user.id, ...CATEGORIES.map(c => (current[c] ? 1 : 0)));
    return NextResponse.json({ ok: true, prefs: current });
  });
}
