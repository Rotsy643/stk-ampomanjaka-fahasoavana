import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { sendPush, pushConfigured } from "@/lib/push";

// Bouton « Envoyer une notification test » du profil
export async function POST() {
  return withUser(async (user) => {
    if (!pushConfigured()) return NextResponse.json({ error: "Les notifications ne sont pas encore activées sur ce site" }, { status: 503 });
    const sent = await sendPush([user.id], "messages", { title: "STK Ampomanjaka", body: "Les notifications fonctionnent sur cet appareil.", tag: "test", url: "/profil" });
    if (!sent) return NextResponse.json({ error: "Aucun appareil enregistré : activez d'abord les notifications" }, { status: 404 });
    return NextResponse.json({ ok: true, sent });
  });
}
