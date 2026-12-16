import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSessionToken } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { name, email, password, voice, code } = await req.json();
    const invite = process.env.INVITE_CODE;
    // En production, pas de code configuré = inscriptions fermées
    if (invite ? code !== invite : process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Code d'invitation incorrect" }, { status: 403 });
    }
    if (!name || !email || !password) {
      return NextResponse.json({ error: "Tous les champs sont requis" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Le mot de passe doit contenir au moins 6 caractères" }, { status: 400 });
    }
    const exists = await db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
    if (exists) {
      return NextResponse.json({ error: "Un compte existe déjà avec cet email" }, { status: 409 });
    }
    const count = await db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number };
    const role = count.c === 0 ? "admin" : "member";
    const hash = await bcrypt.hash(password, 10);
    const info = await db
      .prepare("INSERT INTO users (name, email, password_hash, role, voice) VALUES (?, ?, ?, ?, ?)")
      .run(name, email.toLowerCase(), hash, role, voice || "");
    const newId = Number(info.lastInsertRowid);
    const groupIds = await db.prepare("SELECT id FROM conversations WHERE is_group = 1").all() as { id: number }[];
    const insMember = db.prepare("INSERT OR IGNORE INTO conversation_members (conversation_id, user_id) VALUES (?, ?)");
    for (const g of groupIds) await insMember.run(g.id, newId);
    const token = await createSessionToken(newId);
    const res = NextResponse.json({ ok: true, role });
    res.cookies.set("stk_session", token, {
      httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/"
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
