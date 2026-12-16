"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen, ImagePlus, FileText, Video, Upload, Loader2, Trash2, Download } from "lucide-react";
import Avatar from "@/components/Avatar";
import Lightbox from "@/components/Lightbox";
import { sendFile } from "@/lib/upload-client";

type Item = {
  key: string; id: number | null; url: string; name: string; type: string; size: number;
  category: "album" | "document" | "video"; created_at: string;
  author_name: string; author_avatar: string; can_delete: boolean;
};

const TABS = [
  { id: "album", label: "Photos", icon: ImagePlus, accept: "image/*" },
  { id: "document", label: "Documents", icon: FileText, accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt" },
  { id: "video", label: "Vidéos", icon: Video, accept: "video/*" },
] as const;

const MAX = 50 * 1024 * 1024;

function fmtSize(n: number) {
  if (!n) return "";
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`;
}

export default function MediathequePage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [tab, setTab] = useState<"album" | "document" | "video">("album");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/library");
      const d = await res.json();
      setItems(d.items || []);
    } catch {
      setItems([]);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []).slice(0, 10);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    setMessage("");
    const sentOk: { url: string; name: string; type: string; size: number }[] = [];
    let failed = 0;
    for (const f of files) {
      if (f.size > MAX) { failed++; continue; }
      const sent = await sendFile(f);
      if (sent) sentOk.push({ url: sent.url, name: f.name, type: f.type || sent.type, size: f.size });
      else failed++;
    }
    if (sentOk.length) {
      const res = await fetch("/api/library", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: sentOk }),
      });
      if (!res.ok) failed += sentOk.length;
    }
    setBusy(false);
    if (failed) setMessage(`${failed} fichier(s) non envoyé(s) (type non autorisé ou plus de 50 Mo).`);
    await load();
  }

  async function remove(it: Item) {
    if (it.id === null || !window.confirm("Supprimer ce fichier définitivement ?")) return;
    const res = await fetch(`/api/library/${it.id}`, { method: "DELETE" });
    if (res.ok) setItems(prev => prev && prev.filter(x => x.key !== it.key));
    else setMessage("Suppression impossible.");
  }

  if (!items) return <div className="card p-4"><div className="skeleton h-40 w-full" /></div>;

  const count = (c: string) => items.filter(i => i.category === c).length;
  const shown = items.filter(i => i.category === tab);
  const current = TABS.find(t => t.id === tab)!;
  const chip = (active: boolean) => `btn-ghost !py-1.5 !px-3 text-sm ${active ? "!border-brand-400 !bg-brand-50 !text-brand-700" : "text-slate-600"}`;
  const who = (i: Item) => `${i.author_name} · ${new Date(i.created_at + "Z").toLocaleDateString("fr-FR")}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderOpen size={22} className="text-brand-600" />
          <h1 className="text-xl font-bold text-slate-800">Médiathèque</h1>
        </div>
        <button onClick={() => fileRef.current?.click()} disabled={busy} className="btn-primary !py-2">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Ajouter
        </button>
        <input ref={fileRef} type="file" accept={current.accept} multiple hidden onChange={onPick} />
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)} className={`${chip(tab === id)} inline-flex items-center gap-1.5`}>
            <Icon size={15} /> {label} ({count(id)})
          </button>
        ))}
      </div>
      {message && <p className="text-sm text-red-500">{message}</p>}

      {shown.length === 0 && (
        <div className="card p-10 text-center text-slate-400">Rien ici pour le moment. Utilisez « Ajouter » pour envoyer des fichiers.</div>
      )}

      {tab === "album" && shown.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {shown.map((it, idx) => (
            <div key={it.key} className="card relative overflow-hidden !p-0">
              <button type="button" onClick={() => setOpen(idx)} aria-label="Agrandir la photo" className="block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.url} alt="" className="h-36 w-full cursor-zoom-in object-cover sm:h-44" loading="lazy" />
              </button>
              <div className="flex items-center gap-1 px-2 py-1.5">
                <p className="min-w-0 flex-1 truncate text-[11px] text-slate-500">{who(it)}</p>
                {it.can_delete && (
                  <button onClick={() => remove(it)} aria-label="Supprimer" className="text-slate-400 hover:text-red-500"><Trash2 size={14} /></button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {open !== null && <Lightbox images={shown.map(i => i.url)} start={open} onClose={() => setOpen(null)} />}

      {tab === "document" && shown.length > 0 && (
        <div className="card divide-y divide-slate-100 p-2">
          {shown.map(it => (
            <div key={it.key} className="flex items-center gap-3 px-2 py-3">
              <FileText size={22} className="shrink-0 text-brand-600" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{it.name}</p>
                <p className="truncate text-xs text-slate-400">{who(it)}{it.size ? ` · ${fmtSize(it.size)}` : ""}</p>
              </div>
              <a href={it.url} target="_blank" rel="noopener noreferrer" className="btn-ghost !px-3 !py-1.5 text-sm">
                <Download size={15} /> Ouvrir
              </a>
              {it.can_delete && (
                <button onClick={() => remove(it)} aria-label="Supprimer" className="text-slate-400 hover:text-red-500"><Trash2 size={16} /></button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "video" && shown.length > 0 && (
        <div className="space-y-4">
          {shown.map(it => (
            <div key={it.key} className="card p-3">
              <video src={it.url} controls preload="metadata" className="w-full rounded-xl bg-black" />
              <div className="mt-2 flex items-center gap-2">
                <Avatar name={it.author_name} src={it.author_avatar} size={24} />
                <p className="min-w-0 flex-1 truncate text-sm text-slate-600">{it.name ? `${it.name} · ` : ""}{who(it)}{it.size ? ` · ${fmtSize(it.size)}` : ""}</p>
                {it.can_delete && (
                  <button onClick={() => remove(it)} aria-label="Supprimer" className="text-slate-400 hover:text-red-500"><Trash2 size={16} /></button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
