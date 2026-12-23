"use client";
import { useState } from "react";
import { Pencil, Trash2, X, Loader2, Megaphone } from "lucide-react";

type Media = { url: string; type: string };
type Props = {
  post: { id: number; user_id: number; content: string; media: Media[]; is_news: number };
  me: { id: number; role: string };
  onDone: () => Promise<void>;
};

export default function PostActions({ post, me, onDone }: Props) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [content, setContent] = useState("");
  const [isNews, setIsNews] = useState(false);
  const [media, setMedia] = useState<Media[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isAuthor = me.id === post.user_id;
  if (!isAuthor && me.role !== "admin") return null;

  function open(next: "edit" | "delete") {
    setContent(post.content);
    setIsNews(post.is_news === 1);
    setMedia(post.media);
    setError("");
    setMode(next);
  }

  async function send(init: RequestInit) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/posts/${post.id}`, init);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Une erreur est survenue. Réessayez.");
        return;
      }
      setMode(null);
      await onDone();
    } catch {
      setError("Pas de connexion. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const save = () => send({
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, is_news: isNews, keep: media.map(m => m.url) }),
  });

  return (
    <div className="flex shrink-0 gap-1">
      {isAuthor && (
        <button type="button" onClick={() => open("edit")} aria-label="Modifier la publication"
          className="rounded-lg p-2 text-slate-400 hover:text-brand-600">
          <Pencil size={16} />
        </button>
      )}
      <button type="button" onClick={() => open("delete")} aria-label="Supprimer la publication"
        className="rounded-lg p-2 text-slate-400 hover:text-rose-500">
        <Trash2 size={16} />
      </button>

      {mode && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div role="dialog" aria-modal="true" className="card max-h-[80vh] w-full max-w-md overflow-y-auto p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold text-slate-800">
                {mode === "edit" ? "Modifier la publication" : "Supprimer la publication ?"}
              </p>
              <button type="button" onClick={() => setMode(null)} disabled={busy} aria-label="Fermer" className="rounded-lg p-1">
                <X size={18} />
              </button>
            </div>

            {mode === "edit" ? (
              <>
                <textarea value={content} onChange={e => setContent(e.target.value)} rows={5} className="input resize-none" />
                {media.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {media.map(m => (
                      <div key={m.url} className="relative overflow-hidden rounded-lg border border-slate-200">
                        {m.type.startsWith("video/")
                          ? <video src={m.url} className="h-20 w-28 object-cover" />
                          // eslint-disable-next-line @next/next/no-img-element
                          : <img src={m.url} alt="" className="h-20 w-28 object-cover" />}
                        <button type="button" aria-label="Retirer" onClick={() => setMedia(prev => prev.filter(x => x.url !== m.url))}
                          className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <button type="button" onClick={() => setIsNews(!isNews)} aria-pressed={isNews}
                  className={`btn-ghost mt-3 !py-2 !px-3 ${isNews ? "!border-brand-400 !bg-brand-50 !text-brand-700" : "text-slate-600"}`}>
                  <Megaphone size={16} /> Actualité
                </button>
              </>
            ) : (
              <p className="text-sm text-slate-600">
                Les commentaires, les j&apos;aime, les photos et les vidéos seront supprimés aussi. C&apos;est définitif.
              </p>
            )}

            {error && <p className="mt-3 text-sm text-rose-500">{error}</p>}

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setMode(null)} disabled={busy} className="btn-ghost !py-2">Annuler</button>
              <button type="button" disabled={busy} className={`btn-primary !py-2 ${mode === "delete" ? "!bg-rose-600 !bg-none" : ""}`}
                onClick={mode === "edit" ? save : () => send({ method: "DELETE" })}>
                {busy && <Loader2 size={16} className="animate-spin" />}
                {mode === "edit" ? "Enregistrer" : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
