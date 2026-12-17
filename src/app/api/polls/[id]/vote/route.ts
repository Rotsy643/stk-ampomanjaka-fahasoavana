import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

// Remplace le vote du membre par la liste d'options reçue (liste vide = retirer son vote)
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const poll = (await db.prepare("SELECT id, multiple, closed FROM polls WHERE id = ?").get(Number(id))) as
      { id: number; multiple: number; closed: number } | undefined;
    if (!poll) return NextResponse.json({ error: "Sondage introuvable" }, { status: 404 });
    if (poll.closed) return NextResponse.json({ error: "Ce sondage est clôturé" }, { status: 403 });
    const body = await req.json();
    const rawIds: unknown[] = Array.isArray(body.option_ids) ? body.option_ids : [];
    let ids: number[] = [...new Set(rawIds.map(Number))].filter(n => Number.isInteger(n));
    if (!poll.multiple) ids = ids.slice(0, 1);
    const valid = ((await db.prepare("SELECT id FROM poll_options WHERE poll_id = ?").all(poll.id)) as { id: number }[]).map(o => o.id);
    ids = ids.filter(n => valid.includes(n));
    await db.prepare("DELETE FROM poll_votes WHERE poll_id = ? AND user_id = ?").run(poll.id, user.id);
    for (const optionId of ids) {
      await db.prepare("INSERT INTO poll_votes (poll_id, option_id, user_id) VALUES (?, ?, ?)").run(poll.id, optionId, user.id);
    }
    return NextResponse.json({ ok: true });
  });
}
