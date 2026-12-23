import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { notify, snippet } from "@/lib/push";
import { REACTIONS } from "@/lib/reactions";

// Réagir : la même réaction une deuxième fois la retire, une autre la remplace
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const postId = Number((await params).id);
    const emoji = String((await req.json()).emoji || "");
    if (!REACTIONS.includes(emoji)) return NextResponse.json({ error: "Réaction non valide" }, { status: 400 });
    const post = (await db.prepare("SELECT user_id, content FROM posts WHERE id = ?").get(postId)) as { user_id: number; content: string } | undefined;
    if (!post) return NextResponse.json({ error: "Publication introuvable" }, { status: 404 });

    const old = (await db.prepare("SELECT emoji FROM post_likes WHERE post_id = ? AND user_id = ?").get(postId, user.id)) as { emoji: string } | undefined;
    if (old?.emoji === emoji) {
      await db.prepare("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?").run(postId, user.id);
      return NextResponse.json({ ok: true });
    }
    await db.prepare(
      "INSERT INTO post_likes (post_id, user_id, emoji) VALUES (?, ?, ?) ON CONFLICT(post_id, user_id) DO UPDATE SET emoji = excluded.emoji"
    ).run(postId, user.id, emoji);
    // L'auteur est prévenu à la première réaction d'un membre (pas pour la sienne)
    if (!old && post.user_id !== user.id) {
      notify([post.user_id], "likes", {
        title: `${user.name} a réagi ${emoji} à votre publication`, body: snippet(post.content) || "Touchez pour voir", url: "/", tag: `like-${postId}`,
      });
    }
    return NextResponse.json({ ok: true });
  });
}
