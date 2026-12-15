import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const { content } = await req.json();
    if (!content?.trim()) return NextResponse.json({ error: "Commentaire vide" }, { status: 400 });
    const info = db.prepare("INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)")
      .run(Number(id), user.id, content.trim());
    const comment = db.prepare(`
      SELECT c.*, u.name as author_name, u.avatar as author_avatar, u.voice as author_voice FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?
    `).get(info.lastInsertRowid);
    return NextResponse.json({ comment });
  });
}
