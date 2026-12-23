import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { notify, snippet } from "@/lib/push";
import { isMember } from "@/lib/chat";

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
    // Jusqu'où les autres ont lu (pour les coches ✓✓)
    const reads = await db.prepare(
      "SELECT user_id, last_read_id FROM conversation_reads WHERE conversation_id = ? AND user_id != ?"
    ).all(convId, user.id);
    const reactions = await db.prepare(`
      SELECT r.message_id, r.user_id, r.emoji, u.name FROM message_reactions r
      JOIN messages m ON m.id = r.message_id JOIN users u ON u.id = r.user_id
      WHERE m.conversation_id = ?
    `).all(convId);
    return NextResponse.json({ messages, reads, reactions });
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const convId = Number(id);
    if (!(await isMember(convId, user.id))) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    const { content, attachment } = await req.json();
    const text = String(content || "").trim();
    let url = "", name = "", kind = "";
    if (attachment) {
      url = String(attachment.url || "");
      // Seuls les fichiers envoyés par l'application sont acceptés
      const ok = url.startsWith("/api/files/") || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(url);
      kind = String(attachment.kind);
      if (!ok || !["image", "video", "voice", "file"].includes(kind)) {
        return NextResponse.json({ error: "Pièce jointe invalide" }, { status: 400 });
      }
      name = String(attachment.name || "Fichier").slice(0, 150);
    }
    if (!text && !url) return NextResponse.json({ error: "Message vide" }, { status: 400 });
    const info = await db.prepare(
      "INSERT INTO messages (conversation_id, user_id, content, attachment_url, attachment_name, attachment_kind) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(convId, user.id, text, url, name, kind);

    // Notification aux autres membres de la conversation (le groupe STK = tous les membres)
    const conv = (await db.prepare("SELECT is_group, name FROM conversations WHERE id = ?").get(convId)) as { is_group: number; name: string };
    const rows = (conv.is_group && conv.name === "STK"
      ? await db.prepare("SELECT id as user_id FROM users WHERE id != ?").all(user.id)
      : await db.prepare("SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id != ?").all(convId, user.id)) as { user_id: number }[];
    const preview = text ? snippet(text)
      : kind === "image" ? "📷 Photo" : kind === "video" ? "🎥 Vidéo" : kind === "voice" ? "🎤 Message vocal" : `📎 ${name}`;
    notify(rows.map(r => r.user_id), "messages", {
      title: conv.is_group ? `${user.name} · ${conv.name || "Groupe"}` : user.name,
      body: preview, url: "/chat", tag: `chat-${convId}`,
    });
    return NextResponse.json({ ok: true, id: info.lastInsertRowid });
  });
}
