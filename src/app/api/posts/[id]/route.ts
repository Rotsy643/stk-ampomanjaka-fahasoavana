import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { deleteStoredFile } from "@/lib/storage";

type PostRow = { id: number; user_id: number; media: string };
type Media = { url: string; type: string };
type Ctx = { params: Promise<{ id: string }> };

const findPost = async (id: string) =>
  (await db.prepare("SELECT id, user_id, media FROM posts WHERE id = ?").get(Number(id))) as PostRow | undefined;

const notFound = () => NextResponse.json({ error: "Publication introuvable" }, { status: 404 });

// Efface un fichier seulement s'il ne sert nulle part ailleurs dans l'application
async function releaseFile(url: string) {
  if (!url) return;
  const used = await db.prepare(`
    SELECT 1 FROM posts WHERE instr(media, ?) > 0
    UNION ALL SELECT 1 FROM songs WHERE solfa_path = ? OR playback_path = ?
    UNION ALL SELECT 1 FROM messages WHERE attachment_url = ?
    UNION ALL SELECT 1 FROM library_files WHERE url = ?
    UNION ALL SELECT 1 FROM users WHERE avatar = ?
    UNION ALL SELECT 1 FROM settings WHERE value = ?
    LIMIT 1
  `).get(JSON.stringify(url), url, url, url, url, url, url);
  if (!used) await deleteStoredFile(url);
}

// Modifier : l'auteur de la publication seulement
export async function PATCH(req: Request, { params }: Ctx) {
  return withUser(async (user) => {
    const post = await findPost((await params).id);
    if (!post) return notFound();
    if (post.user_id !== user.id) {
      return NextResponse.json({ error: "Seul l'auteur peut modifier cette publication" }, { status: 403 });
    }
    const body = await req.json();
    const content = String(body.content || "").trim();
    const oldMedia = JSON.parse(post.media || "[]") as Media[];
    // On peut retirer des photos ou vidéos, pas en ajouter
    const keep: unknown[] = Array.isArray(body.keep) ? body.keep : [];
    const media = oldMedia.filter(m => keep.includes(m.url));
    if (!content && !media.length) {
      return NextResponse.json({ error: "La publication ne peut pas être vide" }, { status: 400 });
    }
    await db.prepare("UPDATE posts SET content = ?, media = ?, is_news = ? WHERE id = ?")
      .run(content, JSON.stringify(media), body.is_news ? 1 : 0, post.id);
    for (const m of oldMedia) {
      if (!keep.includes(m.url)) await releaseFile(m.url);
    }
    return NextResponse.json({ ok: true });
  });
}

// Supprimer : l'auteur ou l'administrateur
export async function DELETE(_req: Request, { params }: Ctx) {
  return withUser(async (user) => {
    const post = await findPost((await params).id);
    if (!post) return notFound();
    if (post.user_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Vous ne pouvez pas supprimer cette publication" }, { status: 403 });
    }
    await db.prepare("DELETE FROM post_likes WHERE post_id = ?").run(post.id);
    await db.prepare("DELETE FROM comments WHERE post_id = ?").run(post.id);
    await db.prepare("DELETE FROM posts WHERE id = ?").run(post.id);
    for (const m of JSON.parse(post.media || "[]") as Media[]) await releaseFile(m.url);
    return NextResponse.json({ ok: true });
  });
}
