import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { del } from "@vercel/blob";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export const runtime = "nodejs";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const file = (await db.prepare("SELECT id, user_id, url FROM library_files WHERE id = ?").get(Number(id))) as
      { id: number; user_id: number; url: string } | undefined;
    if (!file) return NextResponse.json({ error: "Fichier introuvable" }, { status: 404 });
    if (file.user_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    // On libère aussi la place dans le stockage (ignoré si le fichier a déjà disparu)
    try {
      if (file.url.startsWith("/api/files/")) {
        const parts = file.url.replace("/api/files/", "").split("/");
        if (!parts.some(p => p.includes("..") || p === "")) {
          fs.rmSync(path.join(process.cwd(), "data", "uploads", ...parts), { force: true });
        }
      } else {
        await del(file.url);
      }
    } catch {}
    await db.prepare("DELETE FROM library_files WHERE id = ?").run(file.id);
    return NextResponse.json({ ok: true });
  });
}
