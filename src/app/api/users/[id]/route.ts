import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

// Profil d'un membre : jamais l'email ni le mot de passe
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const id = Number((await params).id);
    const member = await db.prepare(`
      SELECT id, name, role, voice, avatar, created_at, last_seen,
        COALESCE(last_seen > datetime('now', '-60 seconds'), 0) as online
      FROM users WHERE id = ?
    `).get(id);
    if (!member) return NextResponse.json({ error: "Membre introuvable" }, { status: 404 });
    const posts = await db.prepare(
      "SELECT id, content, media, created_at FROM posts WHERE user_id = ? ORDER BY id DESC LIMIT 20"
    ).all(id);
    return NextResponse.json({ member, posts, isMe: user.id === id });
  });
}
