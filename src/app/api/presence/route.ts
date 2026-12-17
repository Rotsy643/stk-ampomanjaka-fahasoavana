import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { nextSaturday, isSaturday, addDays, deadlineMs } from "@/lib/saturday";

const STATUSES = ["present", "absent", "retard"];

export async function GET(req: Request) {
  return withUser(async (user) => {
    const next = nextSaturday();
    let date = new URL(req.url).searchParams.get("date") || next;
    if (!isSaturday(date)) date = next;
    const members = await db.prepare(`
      SELECT u.id, u.name, u.voice, u.avatar, u.role, a.status, a.note
      FROM users u LEFT JOIN attendance a ON a.user_id = u.id AND a.session_date = ?
      ORDER BY u.name COLLATE NOCASE
    `).all(date);
    return NextResponse.json({
      date, next, me: user.id, is_admin: user.role === "admin",
      deadline: new Date(deadlineMs(date)).toISOString(), members,
    });
  });
}

export async function PUT(req: Request) {
  return withUser(async (user) => {
    const body = await req.json();
    const date = String(body.date || "");
    const status = String(body.status || "");
    const target = body.user_id ? Number(body.user_id) : user.id;
    const next = nextSaturday();
    if (!isSaturday(date) || date < addDays(next, -56) || date > addDays(next, 84)) {
      return NextResponse.json({ error: "Date invalide : la répétition a lieu le samedi" }, { status: 400 });
    }
    if (!STATUSES.includes(status)) return NextResponse.json({ error: "Statut invalide" }, { status: 400 });
    if (target !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Seul l'administrateur peut répondre pour un autre membre" }, { status: 403 });
    }
    const exists = await db.prepare("SELECT 1 FROM users WHERE id = ?").get(target);
    if (!exists) return NextResponse.json({ error: "Membre introuvable" }, { status: 404 });
    // Le motif ne sert qu'en cas d'absence (obligatoire) ou de retard (facultatif)
    const note = status === "present" ? "" : String(body.note || "").trim().slice(0, 200);
    if (status === "absent" && !note) {
      return NextResponse.json({ error: "Le motif est obligatoire en cas d'absence" }, { status: 400 });
    }
    await db.prepare(`
      INSERT INTO attendance (session_date, user_id, status, note, updated_at) VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT(session_date, user_id) DO UPDATE SET status = excluded.status, note = excluded.note, updated_at = datetime('now')
    `).run(date, target, status, note);
    return NextResponse.json({ ok: true });
  });
}
