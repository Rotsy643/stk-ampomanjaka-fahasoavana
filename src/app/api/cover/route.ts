import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { del } from "@vercel/blob";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export const runtime = "nodejs";

// Seuls les fichiers envoyés vers notre propre stockage sont acceptés
const URL_OK = (u: string) =>
  u.startsWith("/api/files/images/") || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(u);

export async function GET() {
  return withUser(async () => {
    const row = (await db.prepare("SELECT value FROM settings WHERE key = 'cover_url'").get()) as { value: string } | undefined;
    const count = (await db.prepare("SELECT COUNT(*) as n FROM users").get()) as { n: number } | undefined;
    return NextResponse.json({ url: row?.value || "", members: Number(count?.n ?? 0) });
  });
}

// Changer (ou retirer avec url = "") la photo de couverture : administrateur seulement
export async function PUT(req: Request) {
  return withUser(async (user) => {
    if (user.role !== "admin") return NextResponse.json({ error: "Réservé à l'administrateur" }, { status: 403 });
    const body = await req.json();
    const url = String(body.url || "");
    if (url && !URL_OK(url)) return NextResponse.json({ error: "Image non valide" }, { status: 400 });

    const old = (await db.prepare("SELECT value FROM settings WHERE key = 'cover_url'").get()) as { value: string } | undefined;
    await db.prepare(
      "INSERT INTO settings (key, value) VALUES ('cover_url', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).run(url);

    // On libère la place de l'ancienne photo dans le stockage (sans bloquer si elle a déjà disparu)
    if (old?.value && old.value !== url) {
      try {
        if (old.value.startsWith("/api/files/")) {
          const parts = old.value.replace("/api/files/", "").split("/");
          if (!parts.some(p => p.includes("..") || p === "")) {
            fs.rmSync(path.join(process.cwd(), "data", "uploads", ...parts), { force: true });
          }
        } else {
          await del(old.value);
        }
      } catch {}
    }
    return NextResponse.json({ ok: true });
  });
}
