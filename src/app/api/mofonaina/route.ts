import { NextResponse } from "next/server";
import fs from "fs";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
// Références du livret Mofon'aina (oct.-déc. 2026) avec Baiboly 1865 et Bible Darby (domaine public)
import LIVRET from "@/lib/mofonaina-2026.json";

const DAYS_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTHS_FR = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];

function dayLabel(d: Date) {
  return `${DAYS_FR[d.getDay()]} ${d.getDate()} ${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
}

// Heure de Madagascar (UTC+3, sans heure d'été), quel que soit le serveur
function today() {
  const d = new Date(Date.now() + 3 * 3600 * 1000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
}

export async function GET(req: Request) {
  return withUser(async () => {
    const { searchParams } = new URL(req.url);
    const force = searchParams.get("force") === "1";
    const now = today();
    const day = now.toISOString().slice(0, 10);

    const cached = await db.prepare("SELECT * FROM verses WHERE day = ?").get(day) as any;
    // Jour présent dans le livret : pas besoin d'IA. Une saisie manuelle reste prioritaire.
    const entry = (LIVRET as Record<string, { reference: string; text_mg: string; text_fr: string }>)[day];
    if (entry && cached?.source !== "manual") {
      await db.prepare(`
        INSERT INTO verses (day, text_mg, text_fr, reference, source) VALUES (?, ?, ?, ?, 'livret')
        ON CONFLICT(day) DO UPDATE SET text_mg = excluded.text_mg, text_fr = excluded.text_fr,
        reference = excluded.reference, source = excluded.source
      `).run(day, entry.text_mg, entry.text_fr, entry.reference);
      return NextResponse.json({ verse: await db.prepare("SELECT * FROM verses WHERE day = ?").get(day) });
    }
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
      const model = process.env.XAI_MODEL || "grok-4.7";
      const prompt = `Cette photo vient du livret "Mofon'aina ${now.getFullYear()}" (versets bibliques quotidiens en malgache). La date d'aujourd'hui est : ${dayLabel(now)} (${day}).

1) Trouve sur la photo l'entrée de cette date exacte.
2) Recopie sa référence biblique.
3) Recopie le texte malgache uniquement s'il est lisible sur la photo, puis traduis-le en français.
N'invente rien et ne cite pas la Bible de mémoire : si une information n'est pas visible, laisse une chaîne vide.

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
          max_tokens: 4000,
        }),
      });
      if (!res.ok) throw new Error(`Erreur API IA (${res.status}) : ${(await res.text()).slice(0, 300)}`);
      const data = await res.json();
      // Certains modèles écrivent leur raisonnement entre <think> : on le retire
      const text: string = (data.choices?.[0]?.message?.content || "").replace(/<think>[\s\S]*?<\/think>/g, "");
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("Réponse IA illisible");
      const parsed = JSON.parse(match[0]);
      if (!parsed.text_mg && !parsed.reference) throw new Error("Verset introuvable pour cette date");
      await db.prepare(`
        INSERT INTO verses (day, text_mg, text_fr, reference, source) VALUES (?, ?, ?, ?, 'ai')
        ON CONFLICT(day) DO UPDATE SET text_mg = excluded.text_mg, text_fr = excluded.text_fr,
        reference = excluded.reference, source = excluded.source
      `).run(day, parsed.text_mg || "", parsed.text_fr || "", parsed.reference || "");
      const verse = await db.prepare("SELECT * FROM verses WHERE day = ?").get(day);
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
    const day = today().toISOString().slice(0, 10);
    await db.prepare(`
      INSERT INTO verses (day, text_mg, text_fr, reference, source) VALUES (?, ?, ?, ?, 'manual')
      ON CONFLICT(day) DO UPDATE SET text_mg = excluded.text_mg, text_fr = excluded.text_fr,
      reference = excluded.reference, source = excluded.source
    `).run(day, text_mg || "", text_fr || "", reference || "");
    const verse = await db.prepare("SELECT * FROM verses WHERE day = ?").get(day);
    return NextResponse.json({ verse });
  });
}
