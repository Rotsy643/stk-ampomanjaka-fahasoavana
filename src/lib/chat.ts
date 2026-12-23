import { db } from "@/lib/db";

// Le membre a-t-il accès à cette conversation ?
export async function isMember(convId: number, userId: number) {
  const conv = await db.prepare("SELECT is_group FROM conversations WHERE id = ?").get(convId) as
    | { is_group: number }
    | undefined;
  if (!conv) return false;
  if (conv.is_group) return true;
  return !!await db.prepare("SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?")
    .get(convId, userId);
}
