import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    if (user.role !== "admin") return NextResponse.json({ error: "Réservé aux admins" }, { status: 403 });
    const { id } = await params;
    await db.prepare("DELETE FROM schedule WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  });
}
