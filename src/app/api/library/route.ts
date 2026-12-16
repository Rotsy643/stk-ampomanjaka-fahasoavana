import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

type Cat = "album" | "document" | "video";
type Item = {
  key: string; id: number | null; url: string; name: string; type: string; size: number;
  category: Cat; created_at: string; author_name: string; author_avatar: string; can_delete: boolean;
};

const IMG = /\.(jpe?g|png|gif|webp)$/i;
const VID = /\.(mp4|webm|mov)$/i;
const DOC = /\.(pdf|docx?|xlsx?|pptx?|txt)$/i;

// Seuls les fichiers envoyés par notre propre stockage sont acceptés
const URL_OK = (u: string) =>
  u.startsWith("/api/files/") || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(u);

export async function GET() {
  return withUser(async (user) => {
    const lib = await db.prepare(`
      SELECT f.*, u.name as author_name, u.avatar as author_avatar FROM library_files f
      JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC, f.id DESC LIMIT 500
    `).all();
    const posts = await db.prepare(`
      SELECT p.id, p.content, p.media, p.created_at, u.name as author_name, u.avatar as author_avatar
      FROM posts p JOIN users u ON u.id = p.user_id WHERE p.media != '[]'
      ORDER BY p.created_at DESC, p.id DESC LIMIT 300
    `).all();

    const items: Item[] = [];
    for (const f of lib as any[]) {
      items.push({
        key: `f${f.id}`, id: f.id, url: f.url, name: f.name, type: f.type, size: f.size,
        category: f.category, created_at: f.created_at, author_name: f.author_name,
        author_avatar: f.author_avatar || "", can_delete: f.user_id === user.id || user.role === "admin",
      });
    }
    // Les photos et vidéos publiées dans le fil apparaissent aussi dans la médiathèque
    for (const p of posts as any[]) {
      let media: { url: string; type: string }[] = [];
      try { media = JSON.parse(p.media || "[]"); } catch {}
      media.forEach((m, i) => {
        const category: Cat | null = m.type?.startsWith("image/") ? "album" : m.type?.startsWith("video/") ? "video" : null;
        if (!category) return;
        items.push({
          key: `p${p.id}-${i}`, id: null, url: m.url, name: (p.content || "").slice(0, 60),
          type: m.type, size: 0, category, created_at: p.created_at,
          author_name: p.author_name, author_avatar: p.author_avatar || "", can_delete: false,
        });
      });
    }
    items.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
    return NextResponse.json({ items });
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    const { files } = await req.json();
    if (!Array.isArray(files) || files.length === 0 || files.length > 20) {
      return NextResponse.json({ error: "Aucun fichier" }, { status: 400 });
    }
    let added = 0;
    for (const f of files) {
      const name = String(f?.name || "").slice(0, 200);
      const url = String(f?.url || "");
      if (!name || !URL_OK(url)) continue;
      // La catégorie est décidée par l'extension, pas par ce que dit le navigateur
      const category: Cat | null = IMG.test(name) ? "album" : VID.test(name) ? "video" : DOC.test(name) ? "document" : null;
      if (!category) continue;
      await db.prepare(
        "INSERT INTO library_files (user_id, name, url, type, size, category) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(user.id, name, url, String(f?.type || "").slice(0, 120), Math.max(0, Number(f?.size) || 0), category);
      added++;
    }
    if (!added) return NextResponse.json({ error: "Type de fichier non autorisé" }, { status: 415 });
    return NextResponse.json({ ok: true, added });
  });
}
