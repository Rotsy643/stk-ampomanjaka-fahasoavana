"use client";
import { useState } from "react";
import Link from "next/link";
import { SmilePlus, X } from "lucide-react";
import Avatar from "@/components/Avatar";
import { REACTION_LIST } from "@/lib/reactions";

export type Reaction = { user_id: number; emoji: string; name: string; voice: string; avatar: string };

type Props = { postId: number; reactions: Reaction[]; meId?: number; onDone: () => Promise<void> };

export default function PostReactions({ postId, reactions, meId, onDone }: Props) {
  const [picking, setPicking] = useState(false);
  const [showWho, setShowWho] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mine = REACTION_LIST.find(r => r.emoji === reactions.find(x => x.user_id === meId)?.emoji);
  const used = REACTION_LIST.filter(r => reactions.some(x => x.emoji === r.emoji));

  async function react(emoji: string) {
    setPicking(false);
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/posts/${postId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (!res.ok) setError("Réaction non envoyée. Réessayez.");
      await onDone();
    } catch {
      setError("Pas de connexion. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setPicking(!picking)} disabled={busy} aria-expanded={picking}
        className={`flex items-center gap-1.5 font-medium disabled:opacity-50 ${mine ? "text-brand-600" : "text-slate-500 hover:text-brand-600"}`}>
        {mine ? <><span className="text-base">{mine.emoji}</span> {mine.label}</> : <><SmilePlus size={17} /> Réagir</>}
      </button>
      {reactions.length > 0 && (
        <button type="button" onClick={() => setShowWho(true)} aria-label="Voir qui a réagi" className="text-slate-500 hover:underline">
          {used.map(r => r.emoji).join("")} {reactions.length}
        </button>
      )}
      {error && <span className="text-xs text-rose-500">{error}</span>}

      {picking && (
        <div className="order-last flex w-full flex-wrap gap-1">
          {REACTION_LIST.map(r => (
            <button key={r.emoji} type="button" onClick={() => react(r.emoji)} aria-pressed={mine?.emoji === r.emoji}
              className={`flex min-w-[3.5rem] flex-col items-center rounded-xl px-1 py-1 ${mine?.emoji === r.emoji ? "bg-brand-100" : ""}`}>
              <span className="text-2xl">{r.emoji}</span>
              <span className="text-[11px] text-slate-500">{r.label}</span>
            </button>
          ))}
        </div>
      )}

      {showWho && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setShowWho(false)}>
          <div className="card max-h-[70vh] w-full max-w-sm overflow-y-auto p-4" onClick={e => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold text-slate-800">Réactions</p>
              <button type="button" onClick={() => setShowWho(false)} aria-label="Fermer" className="rounded-lg p-1"><X size={18} /></button>
            </div>
            <ul className="space-y-2">
              {reactions.map(l => (
                <li key={l.user_id} className="flex items-center gap-3">
                  <Avatar name={l.name} src={l.avatar} />
                  <Link href={`/membres/${l.user_id}`} className="text-sm font-semibold text-slate-800 hover:underline">{l.name}</Link>
                  {l.voice && <span className="badge">{l.voice}</span>}
                  <span className="ml-auto text-lg">{l.emoji}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
