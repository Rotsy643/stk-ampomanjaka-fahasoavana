import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    if (user.role !== "admin") return NextResponse.json({ error: "Réservé aux admins" }, { status: 403 });
    const { id } = await params;
    const { title, category, tonality, lyrics, solfa_path, playback_path } = await req.json();
    await db.prepare(`
      UPDATE songs SET title = ?, category = ?, tonality = ?, lyrics = ?, solfa_path = ?, playback_path = ? WHERE id = ?
    `).run(title, category, tonality || "", lyrics || "", solfa_path || "", playback_path || "", Number(id));
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    if (user.role !== "admin") return NextResponse.json({ error: "Réservé aux admins" }, { status: 403 });
    const { id } = await params;
    await db.prepare("DELETE FROM schedule WHERE song_id = ?").run(Number(id));
    await db.prepare("DELETE FROM songs WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  });
}
