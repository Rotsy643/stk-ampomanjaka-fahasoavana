"use client";
import Lightbox from "@/components/Lightbox";
import { sendFile } from "@/lib/upload-client";
import Avatar from "@/components/Avatar";
import PostActions from "@/components/PostActions";
import Link from "next/link";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Video, Megaphone, Heart, MessageSquare, Send, Loader2, Info, X } from "lucide-react";

type Media = { url: string; type: string };
type Comment = { id: number; parent_id: number | null; content: string; author_name: string; author_avatar: string; created_at: string; user_id: number };
type Post = {
  id: number; content: string; media: Media[]; is_news: number; created_at: string;
  author_name: string; author_avatar: string; author_voice: string; user_id: number;
  like_count: number; liked_by_me: number; comment_count: number; comments: Comment[];
};

type Me = { id: number; name: string; role: string };
type Liker = { id: number; name: string; voice: string; avatar: string };

function MediaGrid({ media }: { media: Media[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!media.length) return null;
  const images = media.filter(m => m.type.startsWith("image/"));
  const videos = media.filter(m => m.type.startsWith("video/"));
  return (
    <div className="mt-3 grid gap-2">
      {videos.map(m => (
        <video key={m.url} src={m.url} controls className="w-full rounded-xl bg-black" />
      ))}
      {images.length > 0 && (
        <div className={`grid gap-2 ${images.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
          {images.map((m, idx) => (
            <button key={m.url} type="button" onClick={() => setOpen(idx)} aria-label="Agrandir la photo" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" className="w-full cursor-zoom-in rounded-xl object-cover max-h-96" />
            </button>
          ))}
        </div>
      )}
      {open !== null && <Lightbox images={images.map(m => m.url)} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function AccueilPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [content, setContent] = useState("");
  const [isNews, setIsNews] = useState(false);
  const [media, setMedia] = useState<Media[]>([]);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [replyTo, setReplyTo] = useState<Record<number, Comment | null>>({});
  const [commentDraft, setCommentDraft] = useState<Record<number, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [likersFor, setLikersFor] = useState<number | null>(null);
  const [likers, setLikers] = useState<Liker[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [postsRes, meRes] = await Promise.all([
      fetch("/api/posts"), fetch("/api/auth/me")
    ]);
    const { posts } = await postsRes.json();
    const { user } = await meRes.json();
    setPosts((posts || []).map((p: Post) => ({
      ...p,
      media: typeof p.media === "string" ? JSON.parse(p.media || "[]") : (p.media || []),
    })));
    setMe(user);
    setLoaded(true);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function uploadFile(file: File): Promise<Media | null> {
    return sendFile(file);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(files.slice(0, 5).map(uploadFile));
      setMedia(prev => [...prev, ...uploaded.filter(Boolean) as Media[]]);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function publish() {
    if (!content.trim() && !media.length) return;
    setPosting(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, media, is_news: isNews }),
      });
      if (res.ok) {
        setContent(""); setMedia([]); setIsNews(false);
        await load();
      }
    } finally {
      setPosting(false);
    }
  }

  async function toggleLike(id: number) {
    await fetch(`/api/posts/${id}/like`, { method: "POST" });
    setPosts(prev => prev.map(p => p.id === id ? {
      ...p,
      liked_by_me: p.liked_by_me ? 0 : 1,
      like_count: p.like_count + (p.liked_by_me ? -1 : 1),
    } : p));
  }

  async function showLikers(id: number) {
    setLikersFor(id);
    setLikers(null);
    try {
      const res = await fetch(`/api/posts/${id}/like`);
      const data = await res.json();
      setLikers(data.likers || []);
    } catch {
      setLikers([]);
    }
  }

  async function sendComment(id: number) {
    const text = (commentDraft[id] || "").trim();
    if (!text) return;
    const res = await fetch(`/api/posts/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text, parent_id: replyTo[id]?.id }),
    });
    if (res.ok) {
      const { comment } = await res.json();
      setPosts(prev => prev.map(p => p.id === id ? {
        ...p, comment_count: p.comment_count + 1, comments: [...p.comments, comment],
      } : p));
      setReplyTo(prev => ({ ...prev, [id]: null }));
      setCommentDraft(prev => ({ ...prev, [id]: "" }));
    }
  }

  return (
    <div className="space-y-5">
      {me && (
        <div className="card p-4">
          <div className="flex items-start gap-3">
            <Avatar name={me.name} src={(me as { avatar?: string }).avatar} />
            <textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="Quoi de neuf pour la chorale ?"
              rows={2}
              className="input resize-none"
            />
          </div>
          {media.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {media.map(m => (
                <div key={m.url} className="relative overflow-hidden rounded-lg border border-slate-200">
                  {m.type.startsWith("video/")
                    ? <video src={m.url} className="h-20 w-28 object-cover" />
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src={m.url} alt="" className="h-20 w-28 object-cover" />}
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap gap-1">
              <button onClick={() => fileRef.current?.click()} className="btn-ghost !py-2 !px-3 text-slate-600" disabled={uploading}>
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} className="text-emerald-500" />}
                <span className="hidden sm:inline">Photo</span>
              </button>
              <button onClick={() => videoRef.current?.click()} className="btn-ghost !py-2 !px-3 text-slate-600" disabled={uploading}>
                <Video size={16} className="text-rose-500" />
                <span className="hidden sm:inline">Vidéo</span>
              </button>
              <button
                onClick={() => setIsNews(!isNews)}
                className={`btn-ghost !py-2 !px-3 ${isNews ? "!border-brand-400 !bg-brand-50 !text-brand-700" : "text-slate-600"}`}
              >
                <Megaphone size={16} className={isNews ? "text-brand-600" : "text-amber-500"} />
                <span className="hidden sm:inline">Actualité</span>
              </button>
            </div>
            <button onClick={publish} className="btn-primary !py-2" disabled={posting || uploading}>
              {posting && <Loader2 size={16} className="animate-spin" />} Publier
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onPick} />
          <input ref={videoRef} type="file" accept="video/*" multiple hidden onChange={onPick} />
        </div>
      )}

      {!loaded && [0, 1].map(i => (
        <div key={i} className="card space-y-3 p-4">
          <div className="skeleton h-10 w-40" />
          <div className="skeleton h-40 w-full" />
        </div>
      ))}

      {loaded && posts.length === 0 && (
        <div className="card p-10 text-center text-slate-400">
          <Info className="mx-auto mb-3" size={32} />
          Aucune publication pour le moment. Partagez la première actualité de la chorale !
        </div>
      )}

      {posts.map(post => (
        <article key={post.id} className="card p-4">
          <div className="flex items-center gap-3">
            <Link href={`/membres/${post.user_id}`} aria-label={`Profil de ${post.author_name}`}>
              <Avatar name={post.author_name} src={post.author_avatar} />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-800"><Link href={`/membres/${post.user_id}`} className="hover:underline">{post.author_name}</Link>{post.author_voice && <span className="badge ml-2">{post.author_voice}</span>}</p>
                {post.is_news === 1 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                    <Megaphone size={11} /> ACTUALITÉ
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">{new Date(post.created_at + "Z").toLocaleString("fr-FR")}</p>
            </div>
            {me && <PostActions post={post} me={me} onDone={load} />}
          </div>
          {post.content && <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">{post.content}</p>}
          <MediaGrid media={post.media} />

          <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-3 text-sm">
            <div className="flex items-center gap-1.5 font-medium">
              <button onClick={() => toggleLike(post.id)} aria-label="J'aime"
                className={`transition ${post.liked_by_me ? "text-rose-500" : "text-slate-500 hover:text-rose-500"}`}>
                <Heart size={17} fill={post.liked_by_me ? "currentColor" : "none"} />
              </button>
              <button onClick={() => showLikers(post.id)} disabled={post.like_count === 0}
                aria-label="Voir qui a aimé" className="text-slate-500 hover:underline disabled:no-underline">
                {post.like_count}
              </button>
            </div>
            <span className="flex items-center gap-1.5 text-slate-500">
              <MessageSquare size={16} /> {post.comment_count}
            </span>
          </div>

          {post.comments.length > 0 && (
            <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
              {post.comments.filter(c => !c.parent_id)
                .flatMap(root => [root, ...post.comments.filter(r => r.parent_id === root.id)])
                .map(c => (
                <div key={c.id} className={`${c.parent_id ? "ml-8 border-l-2 border-brand-400 pl-3 " : ""}text-sm`}>
                  <span className="mr-1 inline-block align-middle"><Avatar name={c.author_name} src={c.author_avatar} size={22} /></span>
                  <Link href={`/membres/${c.user_id}`} className="font-semibold text-slate-700 hover:underline">{c.author_name}</Link>{" "}
                  <span className="text-slate-600">{c.content}</span>
                  {me && (
                    <button type="button" className="mt-1 block text-xs font-semibold text-brand-600"
                      onClick={() => {
                        setReplyTo(prev => ({ ...prev, [post.id]: c }));
                        document.getElementById(`comment-${post.id}`)?.focus();
                      }}>
                      Répondre
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {me && (
            <>
            {replyTo[post.id] && (
              <p className="mt-3 text-xs text-slate-500">
                Réponse à <strong>{replyTo[post.id]!.author_name}</strong>
                <button type="button" className="ml-2 font-semibold text-brand-600"
                  onClick={() => setReplyTo(prev => ({ ...prev, [post.id]: null }))}>Annuler</button>
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <input
                id={`comment-${post.id}`}
                className="input !py-2"
                placeholder="Écrire un commentaire…"
                value={commentDraft[post.id] || ""}
                onChange={e => setCommentDraft(prev => ({ ...prev, [post.id]: e.target.value }))}
                onKeyDown={e => e.key === "Enter" && sendComment(post.id)}
              />
              <button onClick={() => sendComment(post.id)} className="btn-primary !px-3 !py-2">
                <Send size={15} />
              </button>
            </div>
            </>
          )}
        </article>
      ))}

      {likersFor !== null && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setLikersFor(null)}>
          <div className="card max-h-[70vh] w-full max-w-sm overflow-y-auto p-4" onClick={e => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="flex items-center gap-2 font-semibold text-slate-800"><Heart size={16} className="text-rose-500" /> J&apos;aime</p>
              <button onClick={() => setLikersFor(null)} aria-label="Fermer" className="rounded-lg p-1 hover:bg-slate-100"><X size={18} /></button>
            </div>
            {!likers && <div className="skeleton h-10 w-full" />}
            {likers && likers.length === 0 && <p className="text-sm text-slate-400">Personne pour le moment.</p>}
            {likers && likers.length > 0 && (
              <ul className="space-y-2">
                {likers.map(l => (
                  <li key={l.id} className="flex items-center gap-3">
                    <Avatar name={l.name} src={l.avatar} />
                    <Link href={`/membres/${l.id}`} className="text-sm font-semibold text-slate-800 hover:underline">{l.name}</Link>
                    {l.voice && <span className="badge">{l.voice}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
