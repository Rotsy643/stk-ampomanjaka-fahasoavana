import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { readEvent } from "@/lib/events";

// Tous les événements d'une année (y compris ceux qui chevauchent deux années)
export async function GET(req: Request) {
  return withUser(async (user) => {
    const year = Number(new URL(req.url).searchParams.get("year")) || new Date().getFullYear();
    const events = await db.prepare(
      "SELECT * FROM events WHERE date <= ? AND end_date >= ? ORDER BY date, time, id"
    ).all(`${year}-12-31`, `${year}-01-01`);
    return NextResponse.json({ events, me: { id: user.id, role: user.role } });
  });
}

// Chaque membre peut ajouter un événement
export async function POST(req: Request) {
  return withUser(async (user) => {
    const event = readEvent(await req.json());
    if (!event.values) return NextResponse.json({ error: event.error }, { status: 400 });
    await db.prepare(
      "INSERT INTO events (title, date, end_date, time, location, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(...event.values, user.id);
    return NextResponse.json({ ok: true });
  });
}
