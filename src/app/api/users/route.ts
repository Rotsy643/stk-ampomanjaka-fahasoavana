import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function GET() {
  return withUser(async () => {
    const users = await db.prepare("SELECT id, name, email, role, voice, avatar FROM users ORDER BY name COLLATE NOCASE").all();
    return NextResponse.json({ users });
  });
}
