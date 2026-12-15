import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const postId = Number(id);
    const existing = await db.prepare("SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?").get(postId, user.id);
    if (existing) {
      await db.prepare("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?").run(postId, user.id);
      return NextResponse.json({ liked: false });
    }
    await db.prepare("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)").run(postId, user.id);
    return NextResponse.json({ liked: true });
  });
}
