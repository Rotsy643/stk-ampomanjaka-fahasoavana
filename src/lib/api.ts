import { NextResponse } from "next/server";
import { getSessionUser } from "./auth";
import type { SessionUser } from "./auth";

export async function withUser(
  handler: (user: SessionUser) => Promise<NextResponse>
): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  try {
    return await handler(user);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Erreur serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
