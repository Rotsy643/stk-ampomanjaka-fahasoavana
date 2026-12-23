import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { notify, snippet } from "@/lib/push";

export async function GET() {
  return withUser(async () => {
    const rows = await db.prepare(`
      SELECT p.*, u.name as author_name, u.avatar as author_avatar, u.voice as author_voice,
        (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) as comment_count
      FROM posts p JOIN users u ON u.id = p.user_id
      ORDER BY p.created_at DESC, p.id DESC LIMIT 100
    `).all();
    const comments = await db.prepare(`
      SELECT c.*, u.name as author_name, u.avatar as author_avatar, u.voice as author_voice FROM comments c
      JOIN users u ON u.id = c.user_id ORDER BY c.created_at ASC
    `).all();
    const byPost = new Map<number, typeof comments>();
    for (const c of comments as any[]) {
      if (!byPost.has(c.post_id)) byPost.set(c.post_id, []);
      byPost.get(c.post_id)!.push(c);
    }
    const reactions = await db.prepare(`
      SELECT l.post_id, l.user_id, l.emoji, u.name, u.voice, u.avatar FROM post_likes l
      JOIN users u ON u.id = l.user_id ORDER BY u.name COLLATE NOCASE
    `).all();
    const posts = (rows as any[]).map(p => ({
      ...p, comments: byPost.get(p.id) || [], reactions: (reactions as any[]).filter(r => r.post_id === p.id),
    }));
    return NextResponse.json({ posts });
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    const { content, media, is_news } = await req.json();
    if (!content?.trim() && !(media?.length)) {
      return NextResponse.json({ error: "Publication vide" }, { status: 400 });
    }
    const info = await db.prepare(
      "INSERT INTO posts (user_id, content, media, is_news) VALUES (?, ?, ?, ?)"
    ).run(user.id, content?.trim() || "", JSON.stringify(media || []), is_news ? 1 : 0);
    const others = (await db.prepare("SELECT id FROM users WHERE id != ?").all(user.id)) as { id: number }[];
    notify(others.map(o => o.id), "posts", {
      title: is_news ? `Actualité de ${user.name}` : `${user.name} a publié`,
      body: snippet(content || "") || "Nouvelle photo ou vidéo", url: "/", tag: `post-${info.lastInsertRowid}`,
    });
    return NextResponse.json({ ok: true, id: info.lastInsertRowid });
  });
}
