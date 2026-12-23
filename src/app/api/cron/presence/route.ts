import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendPush } from "@/lib/push";
import { nextSaturday, deadlineMs, formatLong } from "@/lib/saturday";

// Appelé par Vercel le jeudi et le vendredi (voir vercel.json) : rappelle de répondre à ceux qui ne l'ont pas fait
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const date = nextSaturday();
  const left = deadlineMs(date) - Date.now();
  if (left <= 0) return NextResponse.json({ ok: true, skipped: "délai dépassé" });
  const missing = (await db.prepare(`
    SELECT u.id FROM users u WHERE NOT EXISTS (SELECT 1 FROM attendance a WHERE a.session_date = ? AND a.user_id = u.id)
  `).all(date)) as { id: number }[];
  const lastCall = left < 12 * 3600 * 1000;
  const sent = await sendPush(missing.map(m => m.id), "presence", {
    title: lastCall ? "Dernier rappel : répétition de samedi" : "Répétition de samedi",
    body: lastCall
      ? `Répondez avant ce soir 20h pour le ${formatLong(date)}.`
      : `Confirmez votre présence pour le ${formatLong(date)} avant vendredi 20h.`,
    url: "/presence", tag: "presence-rappel",
  });
  return NextResponse.json({ ok: true, date, missing: missing.length, sent });
}
