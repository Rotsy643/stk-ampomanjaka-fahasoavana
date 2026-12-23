import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { readEvent } from "@/lib/events";

type Ctx = { params: Promise<{ id: string }> };

// Modification et suppression : celui qui a ajouté l'événement, ou l'administrateur
async function check(id: string, user: { id: number; role: string }) {
  const row = (await db.prepare("SELECT created_by FROM events WHERE id = ?").get(Number(id))) as { created_by: number } | undefined;
  if (!row) return NextResponse.json({ error: "Événement introuvable" }, { status: 404 });
  if (user.role !== "admin" && row.created_by !== user.id) {
    return NextResponse.json({ error: "Seuls son auteur et l'administrateur peuvent changer cet événement" }, { status: 403 });
  }
  return null;
}

export async function PUT(req: Request, { params }: Ctx) {
  return withUser(async (user) => {
    const { id } = await params;
    const refused = await check(id, user);
    if (refused) return refused;
    const event = readEvent(await req.json());
    if (!event.values) return NextResponse.json({ error: event.error }, { status: 400 });
    await db.prepare(
      "UPDATE events SET title = ?, date = ?, end_date = ?, time = ?, location = ?, note = ? WHERE id = ?"
    ).run(...event.values, Number(id));
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return withUser(async (user) => {
    const { id } = await params;
    const refused = await check(id, user);
    if (refused) return refused;
    await db.prepare("DELETE FROM events WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  });
}
