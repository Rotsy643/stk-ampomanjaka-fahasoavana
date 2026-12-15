import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function GET() {
  return withUser(async (user) => {
    const rows = await db.prepare(`
      SELECT c.*, 
        (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) as last_at,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.user_id != ?
          AND m.id > COALESCE((SELECT last_read_id FROM conversation_reads r
            WHERE r.conversation_id = c.id AND r.user_id = ?), 0)) as unread
      FROM conversations c
      LEFT JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ?
      WHERE c.is_group = 1 OR cm.user_id IS NOT NULL
      ORDER BY COALESCE(last_at, c.created_at) DESC
    `).all(user.id, user.id, user.id) as any[];
    const memberStmt = db.prepare(`
      SELECT u.id, u.name FROM conversation_members cm2
      JOIN users u ON u.id = cm2.user_id WHERE cm2.conversation_id = ?
    `);
    const result = await Promise.all(rows.map(async c => ({ ...c, members: await memberStmt.all(c.id) })));
    return NextResponse.json({ conversations: result });
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    const { member_ids, name, is_group } = await req.json();
    if (is_group) {
      const allUsers = await db.prepare("SELECT id FROM users").all() as { id: number }[];
      const info = await db.prepare("INSERT INTO conversations (is_group, name, created_by) VALUES (1, ?, ?)")
        .run(name?.trim() || "Groupe de la chorale", user.id);
      const convId = Number(info.lastInsertRowid);
      const ins = db.prepare("INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)");
      for (const u of allUsers) await ins.run(convId, u.id);
      return NextResponse.json({ ok: true, id: convId });
    }
    const ids: number[] = [...new Set([user.id, ...(member_ids || []).map(Number)])].filter(Boolean);
    if (ids.length === 2) {
      const existing = await db.prepare(`
        SELECT c.id FROM conversations c
        JOIN conversation_members a ON a.conversation_id = c.id AND a.user_id = ?
        JOIN conversation_members b ON b.conversation_id = c.id AND b.user_id = ?
        WHERE c.is_group = 0
      `).get(user.id, ids[1]) as { id: number } | undefined;
      if (existing) return NextResponse.json({ ok: true, id: existing.id });
    }
    const info = await db.prepare("INSERT INTO conversations (is_group, name, created_by) VALUES (0, '', ?)")
      .run(user.id);
    const convId = Number(info.lastInsertRowid);
    const ins = db.prepare("INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?)");
    for (const uid of ids) await ins.run(convId, uid);
    return NextResponse.json({ ok: true, id: convId });
  });
}
