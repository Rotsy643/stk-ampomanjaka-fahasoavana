import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { notify, snippet } from "@/lib/push";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async () => {
    const { id } = await params;
    const likers = await db.prepare(`
      SELECT u.id, u.name, u.voice, u.avatar FROM post_likes l
      JOIN users u ON u.id = l.user_id WHERE l.post_id = ? ORDER BY u.name COLLATE NOCASE
    `).all(Number(id));
    return NextResponse.json({ likers });
  });
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const postId = Number(id);
    const existing = await db.prepare("SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?").get(postId, user.id);
    if (existing) {
      await db.prepare("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?").run(postId, user.id);
      return NextResponse.json({ liked: false });
    }
    await db.prepare("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)").run(postId, user.id);
    // L'auteur est prévenu (pas pour son propre j'aime, ni quand on retire le sien)
    const post = (await db.prepare("SELECT user_id, content FROM posts WHERE id = ?").get(postId)) as { user_id: number; content: string } | undefined;
    if (post && post.user_id !== user.id) {
      notify([post.user_id], "likes", {
        title: `${user.name} a aimé votre publication`, body: snippet(post.content) || "Touchez pour voir", url: "/", tag: `like-${postId}`,
      });
    }
    return NextResponse.json({ liked: true });
  });
}
