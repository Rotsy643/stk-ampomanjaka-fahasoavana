import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { notify, snippet } from "@/lib/push";

const RECENT = "SELECT id FROM polls ORDER BY id DESC LIMIT 50";

export async function GET() {
  return withUser(async (user) => {
    const polls = (await db.prepare(
      "SELECT p.*, u.name as author_name FROM polls p JOIN users u ON u.id = p.created_by ORDER BY p.id DESC LIMIT 50"
    ).all()) as any[];
    const options = (await db.prepare(
      `SELECT * FROM poll_options WHERE poll_id IN (${RECENT}) ORDER BY poll_id, position, id`
    ).all()) as any[];
    const votes = (await db.prepare(
      `SELECT v.poll_id, v.option_id, v.user_id, u.name FROM poll_votes v JOIN users u ON u.id = v.user_id
       WHERE v.poll_id IN (${RECENT}) ORDER BY u.name COLLATE NOCASE`
    ).all()) as any[];

    const result = polls.map(p => {
      const pv = votes.filter(v => v.poll_id === p.id);
      return {
        id: p.id, question: p.question, multiple: !!p.multiple, closed: !!p.closed,
        author_name: p.author_name, created_at: p.created_at,
        can_manage: p.created_by === user.id || user.role === "admin",
        total_voters: new Set(pv.map(v => v.user_id)).size,
        my_votes: pv.filter(v => v.user_id === user.id).map(v => v.option_id),
        options: options.filter(o => o.poll_id === p.id).map(o => {
          const ov = pv.filter(v => v.option_id === o.id);
          return { id: o.id, label: o.label, count: ov.length, voters: ov.map(v => v.name) };
        }),
      };
    });
    return NextResponse.json({ polls: result });
  });
}

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = await req.json();
    const question = String(body.question || "").trim().slice(0, 200);
    const raw: unknown[] = Array.isArray(body.options) ? body.options : [];
    const seen = new Set<string>();
    const options: string[] = [];
    for (const o of raw) {
      const label = String(o ?? "").trim().slice(0, 100);
      if (label && !seen.has(label.toLowerCase())) { seen.add(label.toLowerCase()); options.push(label); }
    }
    if (question.length < 3) return NextResponse.json({ error: "Écrivez la question du sondage" }, { status: 400 });
    if (options.length < 2 || options.length > 8) {
      return NextResponse.json({ error: "Il faut entre 2 et 8 réponses différentes" }, { status: 400 });
    }
    const info = await db.prepare("INSERT INTO polls (question, multiple, created_by) VALUES (?, ?, ?)")
      .run(question, body.multiple ? 1 : 0, user.id);
    for (let i = 0; i < options.length; i++) {
      await db.prepare("INSERT INTO poll_options (poll_id, label, position) VALUES (?, ?, ?)").run(info.lastInsertRowid, options[i], i);
    }
    const others = (await db.prepare("SELECT id FROM users WHERE id != ?").all(user.id)) as { id: number }[];
    notify(others.map(o => o.id), "polls", { title: `Nouveau sondage de ${user.name}`, body: snippet(question), url: "/presence", tag: `poll-${info.lastInsertRowid}` });
    return NextResponse.json({ ok: true, id: info.lastInsertRowid });
  });
}
