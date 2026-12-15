import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function GET(req: Request) {
  return withUser(async () => {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").toLowerCase();
    const category = searchParams.get("category") || "";
    const tonality = searchParams.get("tonality") || "";
    let rows = await db.prepare(`
      SELECT s.*, u.name as author_name FROM songs s
      LEFT JOIN users u ON u.id = s.created_by ORDER BY s.title COLLATE NOCASE
    `).all() as any[];
    if (q) rows = rows.filter(r => r.title.toLowerCase().includes(q) || (r.lyrics || "").toLowerCase().includes(q));
    if (category) rows = rows.filter(r => r.category === category);
    if (tonality) rows = rows.filter(r => r.tonality === tonality);
    return NextResponse.json({ songs: rows });
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    const { title, category, tonality, lyrics, solfa_path, playback_path } = await req.json();
    if (!title?.trim()) return NextResponse.json({ error: "Le titre est requis" }, { status: 400 });
    const info = await db.prepare(`
      INSERT INTO songs (title, category, tonality, lyrics, solfa_path, playback_path, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(title.trim(), category?.trim() || "Divers", tonality || "", lyrics || "",
      solfa_path || "", playback_path || "", user.id);
    return NextResponse.json({ ok: true, id: info.lastInsertRowid });
  });
}
