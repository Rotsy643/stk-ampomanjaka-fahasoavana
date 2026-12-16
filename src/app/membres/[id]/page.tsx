"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, MessageCircle, Pencil } from "lucide-react";
import Avatar from "@/components/Avatar";
import Lightbox from "@/components/Lightbox";
import { lastSeen } from "@/lib/presence";

type Member = { id: number; name: string; role: string; voice: string; avatar: string; created_at: string; last_seen: string | null; online: number };
type Post = { id: number; content: string; media: string; created_at: string };
type Media = { url: string; type: string };

export default function ProfilMembrePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<{ member: Member; posts: Post[]; isMe: boolean } | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/users/${id}`)
      .then(async r => (r.ok ? setData(await r.json()) : setMissing(true)))
      .catch(() => setMissing(true));
  }, [id]);

  async function message() {
    setError("");
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member_ids: [Number(id)], is_group: false }),
    }).catch(() => null);
    if (!res?.ok) { setError("Impossible d'ouvrir la discussion."); return; }
    router.push(`/chat?c=${(await res.json()).id}`);
  }

  if (missing) return <div className="card p-8 text-center text-slate-400">Membre introuvable. <Link href="/membres" className="font-semibold text-brand-600">Voir les membres</Link></div>;
  if (!data) return <div className="card p-4"><div className="skeleton h-40 w-full" /></div>;
  const { member, posts, isMe } = data;

  return (
    <div className="space-y-4">
      <button onClick={() => router.back()} className="flex items-center gap-1.5 text-sm font-semibold text-brand-600">
        <ArrowLeft size={16} /> Retour
      </button>

      <div className="card flex flex-col items-center gap-2 p-6 text-center">
        <button onClick={() => member.avatar && setZoom(member.avatar)} aria-label="Agrandir la photo de profil">
          <Avatar name={member.name} src={member.avatar} size={112} />
        </button>
        <h1 className="text-xl font-bold text-slate-800">{member.name}</h1>
        <div className="flex flex-wrap justify-center gap-2">
          {member.voice && <span className="badge">{member.voice}</span>}
          {member.role === "admin" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">ADMIN</span>}
        </div>
        <p className={`text-sm ${member.online ? "font-semibold text-green-600" : "text-slate-400"}`}>
          {member.online ? "En ligne" : lastSeen(member.last_seen)}
        </p>
        <p className="text-xs text-slate-400">
          Membre depuis le {new Date(member.created_at.replace(" ", "T") + "Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
        </p>
        {isMe ? (
          <Link href="/profil" className="btn-primary mt-2"><Pencil size={16} /> Modifier mon profil</Link>
        ) : (
          <button onClick={message} className="btn-primary mt-2"><MessageCircle size={16} /> Envoyer un message</button>
        )}
        {error && <p role="status" className="text-xs text-red-500">{error}</p>}
      </div>

      <h2 className="font-bold text-slate-800">Publications</h2>
      {posts.length === 0 && <p className="card p-6 text-center text-sm text-slate-400">Aucune publication.</p>}
      {posts.map(p => {
        const media = JSON.parse(p.media || "[]") as Media[];
        return (
          <article key={p.id} className="card p-4">
            <p className="text-xs text-slate-400">{new Date(p.created_at + "Z").toLocaleString("fr-FR")}</p>
            {p.content && <p className="mt-2 whitespace-pre-wrap text-[15px] text-slate-800">{p.content}</p>}
            {media.map(m => m.type.startsWith("video/") ? (
              <video key={m.url} src={m.url} controls preload="metadata" className="mt-2 w-full rounded-xl bg-black" />
            ) : (
              <button key={m.url} onClick={() => setZoom(m.url)} className="mt-2 block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt="" className="max-h-96 w-full rounded-xl object-cover" />
              </button>
            ))}
          </article>
        );
      })}
      {zoom && <Lightbox images={[zoom]} start={0} onClose={() => setZoom(null)} />}
    </div>
  );
}
