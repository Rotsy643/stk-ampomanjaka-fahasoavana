import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function GET(req: Request) {
  return withUser(async () => {
    const { searchParams } = new URL(req.url);
    const upcoming = searchParams.get("upcoming");
    let rows = await db.prepare(`
      SELECT sc.*, s.title as song_title, s.category, s.tonality, s.solfa_path, s.playback_path
      FROM schedule sc JOIN songs s ON s.id = sc.song_id
      ORDER BY sc.event_date ASC
    `).all() as any[];
    if (upcoming) rows = rows.filter(r => r.event_date >= new Date().toISOString().slice(0, 10));
    return NextResponse.json({ schedule: rows });
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    const { song_id, event_date, event_name, note } = await req.json();
    if (!song_id || !event_date) {
      return NextResponse.json({ error: "Chant et date requis" }, { status: 400 });
    }
    const info = await db.prepare(
      "INSERT INTO schedule (song_id, event_date, event_name, note, created_by) VALUES (?, ?, ?, ?, ?)"
    ).run(song_id, event_date, event_name || "", note || "", user.id);
    return NextResponse.json({ ok: true, id: info.lastInsertRowid });
  });
}
