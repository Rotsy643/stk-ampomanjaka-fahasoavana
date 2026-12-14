import { NextResponse } from "next/server";
import fs from "fs";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

const DAYS_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTHS_FR = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];

function dayLabel(d: Date) {
  return `${DAYS_FR[d.getDay()]} ${d.getDate()} ${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
}

export async function GET(req: Request) {
  return withUser(async () => {
    const { searchParams } = new URL(req.url);
    const force = searchParams.get("force") === "1";
    const now = new Date();
    const day = now.toISOString().slice(0, 10);

    const cached = db.prepare("SELECT * FROM verses WHERE day = ?").get(day) as any;
    if (cached && !force) return NextResponse.json({ verse: cached });

    const apiKey = process.env.XAI_API_KEY;
    const imagePath = process.env.MOFONAINA_IMAGE || "data/mofonaina/mofonaina.jpg";
    if (!apiKey || !fs.existsSync(imagePath)) {
      return NextResponse.json({
        verse: cached || null,
        needs_setup: !apiKey ? "api_key" : "image",
        day
      });
    }

    try {
      const b64 = fs.readFileSync(imagePath).toString("base64");
      const baseUrl = (process.env.XAI_BASE_URL || "https://api.x.ai/v1").replace(/\/$/, "");
      const model = process.env.XAI_MODEL || "grok-2-vision-1212";
      const prompt = `Cette photo est celle du livre "Mofon'aina 2027" (recueil quotidien de versets bibliques en malgache). La date d'aujourd'hui est : ${dayLabel(now)} (${day}).

1) Trouve dans le livre le verset correspondant à cette date exacte.
2) Donne le verset en malgache tel qu'écrit dans le livre.
3) Donne une traduction fidèle du même verset en français.
4) Donne la référence biblique (livre, chapitre, verset).

Réponds UNIQUEMENT avec un JSON valide, sans texte autour, au format exact :
{"reference":"...","text_mg":"...","text_fr":"..."}`;

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "user",
              content: [
                { type: "image_url", image_url: { url: `data:image/jpeg;base64,${b64}` } },
                { type: "text", text: prompt },
              ],
            },
          ],
          max_tokens: 800,
        }),
      });
      if (!res.ok) throw new Error(`Erreur API IA (${res.status})`);
      const data = await res.json();
      const text: string = data.choices?.[0]?.message?.content || "";
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("Réponse IA illisible");
      const parsed = JSON.parse(match[0]);
      if (!parsed.text_mg && !parsed.text_fr) throw new Error("Verset introuvable pour cette date");
      db.prepare(`
        INSERT INTO verses (day, text_mg, text_fr, reference, source) VALUES (?, ?, ?, ?, 'ai')
        ON CONFLICT(day) DO UPDATE SET text_mg = excluded.text_mg, text_fr = excluded.text_fr,
        reference = excluded.reference, source = excluded.source
      `).run(day, parsed.text_mg || "", parsed.text_fr || "", parsed.reference || "");
      const verse = db.prepare("SELECT * FROM verses WHERE day = ?").get(day);
      return NextResponse.json({ verse });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Erreur IA";
      return NextResponse.json({ verse: cached || null, error: message, day }, { status: 200 });
    }
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    if (user.role !== "admin") return NextResponse.json({ error: "Réservé aux admins" }, { status: 403 });
    const { text_mg, text_fr, reference } = await req.json();
    const day = new Date().toISOString().slice(0, 10);
    db.prepare(`
      INSERT INTO verses (day, text_mg, text_fr, reference, source) VALUES (?, ?, ?, ?, 'manual')
      ON CONFLICT(day) DO UPDATE SET text_mg = excluded.text_mg, text_fr = excluded.text_fr,
      reference = excluded.reference, source = excluded.source
    `).run(day, text_mg || "", text_fr || "", reference || "");
    const verse = db.prepare("SELECT * FROM verses WHERE day = ?").get(day);
    return NextResponse.json({ verse });
  });
}
