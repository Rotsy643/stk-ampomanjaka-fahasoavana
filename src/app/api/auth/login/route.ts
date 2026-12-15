import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSessionToken } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: "Email et mot de passe requis" }, { status: 400 });
    }
    const user = await db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()) as
      | { id: number; password_hash: string }
      | undefined;
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return NextResponse.json({ error: "Email ou mot de passe incorrect" }, { status: 401 });
    }
    const token = await createSessionToken(user.id);
    const res = NextResponse.json({ ok: true });
    res.cookies.set("stk_session", token, {
      httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/"
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
