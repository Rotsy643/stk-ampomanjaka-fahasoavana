import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { isMember } from "@/lib/chat";
import { REACTIONS } from "@/lib/reactions";

type Ctx = { params: Promise<{ id: string; messageId: string }> };

// Le message, seulement s'il est dans une conversation accessible au membre
async function find(params: Ctx["params"], userId: number) {
  const { id, messageId } = await params;
  if (!(await isMember(Number(id), userId))) return undefined;
  return (await db.prepare("SELECT id, user_id, content FROM messages WHERE id = ? AND conversation_id = ?")
    .get(Number(messageId), Number(id))) as { id: number; user_id: number; content: string } | undefined;
}

const notFound = () => NextResponse.json({ error: "Message introuvable" }, { status: 404 });

// Modifier le texte : l'auteur du message seulement
export async function PATCH(req: Request, { params }: Ctx) {
  return withUser(async (user) => {
    const message = await find(params, user.id);
    if (!message) return notFound();
    if (message.user_id !== user.id) {
      return NextResponse.json({ error: "Seul l'auteur peut modifier ce message" }, { status: 403 });
    }
    const content = String((await req.json()).content || "").trim();
    if (!content) return NextResponse.json({ error: "Message vide" }, { status: 400 });
    if (content !== message.content) {
      await db.prepare("UPDATE messages SET content = ?, edited_at = datetime('now') WHERE id = ?").run(content, message.id);
    }
    return NextResponse.json({ ok: true });
  });
}

// Réagir : la même réaction une deuxième fois la retire, une autre la remplace
export async function POST(req: Request, { params }: Ctx) {
  return withUser(async (user) => {
    const message = await find(params, user.id);
    if (!message) return notFound();
    const emoji = String((await req.json()).emoji || "");
    if (!REACTIONS.includes(emoji)) return NextResponse.json({ error: "Réaction non valide" }, { status: 400 });
    const old = (await db.prepare("SELECT emoji FROM message_reactions WHERE message_id = ? AND user_id = ?")
      .get(message.id, user.id)) as { emoji: string } | undefined;
    if (old?.emoji === emoji) {
      await db.prepare("DELETE FROM message_reactions WHERE message_id = ? AND user_id = ?").run(message.id, user.id);
    } else {
      await db.prepare(
        "INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (?, ?, ?) ON CONFLICT(message_id, user_id) DO UPDATE SET emoji = excluded.emoji"
      ).run(message.id, user.id, emoji);
    }
    return NextResponse.json({ ok: true });
  });
}
