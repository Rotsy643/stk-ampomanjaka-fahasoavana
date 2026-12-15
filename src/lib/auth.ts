import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "./db";
import { getSecret } from "./secret";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  voice: string;
  avatar: string;
};

export async function createSessionToken(userId: number) {
  return await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecret());
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get("stk_session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const uid = payload.uid as number;
    const row = await db
      .prepare("SELECT id, name, email, role, voice, avatar FROM users WHERE id = ?")
      .get(uid) as SessionUser | undefined;
    return row ?? null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Response("Non autorisé", { status: 401 });
  return user;
}
