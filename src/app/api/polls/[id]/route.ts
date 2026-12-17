import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

async function loadPoll(id: string) {
  return (await db.prepare("SELECT id, created_by FROM polls WHERE id = ?").get(Number(id))) as
    { id: number; created_by: number } | undefined;
}

// Clôturer ou rouvrir un sondage
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const poll = await loadPoll(id);
    if (!poll) return NextResponse.json({ error: "Sondage introuvable" }, { status: 404 });
    if (poll.created_by !== user.id && user.role !== "admin") return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    const { closed } = await req.json();
    await db.prepare("UPDATE polls SET closed = ? WHERE id = ?").run(closed ? 1 : 0, poll.id);
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const poll = await loadPoll(id);
    if (!poll) return NextResponse.json({ error: "Sondage introuvable" }, { status: 404 });
    if (poll.created_by !== user.id && user.role !== "admin") return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    await db.prepare("DELETE FROM poll_votes WHERE poll_id = ?").run(poll.id);
    await db.prepare("DELETE FROM poll_options WHERE poll_id = ?").run(poll.id);
    await db.prepare("DELETE FROM polls WHERE id = ?").run(poll.id);
    return NextResponse.json({ ok: true });
  });
}
