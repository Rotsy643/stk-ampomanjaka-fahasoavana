import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { notify, snippet } from "@/lib/push";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const { content, parent_id } = await req.json();
    if (!content?.trim()) return NextResponse.json({ error: "Commentaire vide" }, { status: 400 });
    // Un seul niveau : répondre à une réponse rattache au commentaire principal.
    let parent: number | null = null;
    if (parent_id) {
      const row = await db.prepare("SELECT id, parent_id FROM comments WHERE id = ? AND post_id = ?")
        .get(Number(parent_id), Number(id)) as { id: number; parent_id: number | null } | undefined;
      if (!row) return NextResponse.json({ error: "Commentaire introuvable" }, { status: 404 });
      parent = row.parent_id ?? row.id;
    }
    const info = await db.prepare("INSERT INTO comments (post_id, user_id, content, parent_id) VALUES (?, ?, ?, ?)")
      .run(Number(id), user.id, content.trim(), parent);
    // Notifications : l'auteur de la publication, et l'auteur du commentaire auquel on répond
    const post = (await db.prepare("SELECT user_id FROM posts WHERE id = ?").get(Number(id))) as { user_id: number } | undefined;
    const parentRow = parent
      ? ((await db.prepare("SELECT user_id FROM comments WHERE id = ?").get(parent)) as { user_id: number } | undefined)
      : undefined;
    const text = snippet(content);
    const tag = `comment-${id}`;
    if (parentRow && parentRow.user_id !== user.id) {
      notify([parentRow.user_id], "comments", { title: `${user.name} a répondu à votre commentaire`, body: text, url: "/", tag });
    }
    if (post && post.user_id !== user.id && post.user_id !== parentRow?.user_id) {
      notify([post.user_id], "comments", { title: `${user.name} a commenté votre publication`, body: text, url: "/", tag });
    }
    const comment = await db.prepare(`
      SELECT c.*, u.name as author_name, u.avatar as author_avatar, u.voice as author_voice FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?
    `).get(info.lastInsertRowid);
    return NextResponse.json({ comment });
  });
}
