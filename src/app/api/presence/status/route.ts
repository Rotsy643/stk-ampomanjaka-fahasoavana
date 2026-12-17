import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { nextSaturday, deadlineMs } from "@/lib/saturday";

// Sert au rappel : le membre a-t-il répondu pour la prochaine répétition ?
export async function GET() {
  return withUser(async (user) => {
    const date = nextSaturday();
    const row = await db.prepare("SELECT 1 FROM attendance WHERE session_date = ? AND user_id = ?").get(date, user.id);
    const deadline = deadlineMs(date);
    return NextResponse.json({ date, answered: !!row, overdue: Date.now() > deadline });
  });
}
