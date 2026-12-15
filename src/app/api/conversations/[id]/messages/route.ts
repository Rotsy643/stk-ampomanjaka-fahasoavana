import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

async function isMember(convId: number, userId: number) {
  const conv = await db.prepare("SELECT is_group FROM conversations WHERE id = ?").get(convId) as
    | { is_group: number }
    | undefined;
  if (!conv) return false;
  if (conv.is_group) return true;
  return !!await db.prepare("SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?")
    .get(convId, userId);
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const convId = Number(id);
    if (!(await isMember(convId, user.id))) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    const messages = await db.prepare(`
      SELECT * FROM (SELECT m.*, u.name as author_name, u.avatar as author_avatar, u.voice as author_voice FROM messages m
      JOIN users u ON u.id = m.user_id
      WHERE m.conversation_id = ? ORDER BY m.id DESC LIMIT 500) ORDER BY id ASC
    `).all(convId);
    const last = messages[messages.length - 1] as { id: number } | undefined;
    if (last) {
      await db.prepare(`
        INSERT INTO conversation_reads (conversation_id, user_id, last_read_id) VALUES (?, ?, ?)
        ON CONFLICT(conversation_id, user_id) DO UPDATE SET last_read_id = MAX(last_read_id, excluded.last_read_id)
      `).run(convId, user.id, last.id);
    }
    return NextResponse.json({ messages });
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const convId = Number(id);
    if (!(await isMember(convId, user.id))) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    const { content } = await req.json();
    if (!content?.trim()) return NextResponse.json({ error: "Message vide" }, { status: 400 });
    const info = await db.prepare("INSERT INTO messages (conversation_id, user_id, content) VALUES (?, ?, ?)")
      .run(convId, user.id, content.trim());
    return NextResponse.json({ ok: true, id: info.lastInsertRowid });
  });
}
