import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

const VOICES = ["Soprano", "Alto", "Ténor", "Basse"];

export async function PATCH(req: Request) {
  return withUser(async (user) => {
    const { name, voice, avatar } = await req.json();
    const clean = typeof name === "string" ? name.trim().slice(0, 60) : "";
    if (!clean || !VOICES.includes(voice)) {
      return NextResponse.json({ error: "Nom et voix requis" }, { status: 400 });
    }
    if (avatar && !/^(\/api\/files\/images\/[\w-]+|https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[\w./-]+)\.(jpe?g|png|webp)$/i.test(avatar)) {
      return NextResponse.json({ error: "Photo invalide (JPG, PNG ou WebP)" }, { status: 400 });
    }
    await db.prepare("UPDATE users SET name = ?, voice = ?, avatar = ? WHERE id = ?").run(clean, voice, avatar || "", user.id);
    return NextResponse.json({ ok: true });
  });
}
