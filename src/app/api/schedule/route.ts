import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { notify } from "@/lib/push";
import { formatLong } from "@/lib/saturday";

export async function GET(req: Request) {
  return withUser(async () => {
    const { searchParams } = new URL(req.url);
    const upcoming = searchParams.get("upcoming");
    let rows = await db.prepare(`
      SELECT sc.*, s.title as song_title, s.category, s.tonality, s.solfa_path, s.playback_path
      FROM schedule sc JOIN songs s ON s.id = sc.song_id
      ORDER BY sc.event_date ASC, sc.id ASC
    `).all() as any[];
    if (upcoming) rows = rows.filter(r => r.event_date >= new Date().toISOString().slice(0, 10));
    return NextResponse.json({ schedule: rows });
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = await req.json();
    const event_date = String(body.event_date || "");
    const event_name = String(body.event_name || "").trim().slice(0, 120);
    const note = String(body.note || "");
    // Une liste de chants (song_ids) ; l'ancien format avec un seul song_id reste accepté
    const raw: unknown[] = Array.isArray(body.song_ids) ? body.song_ids : body.song_id ? [body.song_id] : [];
    const songIds = [...new Set(raw.map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 50);
    if (!songIds.length || !/^\d{4}-\d{2}-\d{2}$/.test(event_date)) {
      return NextResponse.json({ error: "Chant(s) et date requis" }, { status: 400 });
    }
    // Les chants sont enregistrés dans l'ordre reçu : c'est l'ordre du programme
    let added = 0;
    for (const sid of songIds) {
      const exists = await db.prepare("SELECT 1 FROM songs WHERE id = ?").get(sid);
      if (!exists) continue;
      const dup = await db.prepare("SELECT 1 FROM schedule WHERE song_id = ? AND event_date = ? AND event_name = ?").get(sid, event_date, event_name);
      if (dup) continue;
      await db.prepare(
        "INSERT INTO schedule (song_id, event_date, event_name, note, created_by) VALUES (?, ?, ?, ?, ?)"
      ).run(sid, event_date, event_name, note, user.id);
      added++;
    }
    if (added > 0) {
      const others = (await db.prepare("SELECT id FROM users WHERE id != ?").all(user.id)) as { id: number }[];
      notify(others.map(o => o.id), "programmes", {
        title: `Programme de chants : ${event_name || "Culte"}`,
        body: `${formatLong(event_date)} · ${added} chant${added > 1 ? "s" : ""} ajouté${added > 1 ? "s" : ""}`,
        url: "/gestion", tag: `programme-${event_date}`,
      });
    }
    return NextResponse.json({ ok: true, added });
  });
}
