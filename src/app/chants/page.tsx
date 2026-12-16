"use client";
import Lightbox from "@/components/Lightbox";
import { sendFile } from "@/lib/upload-client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Search, FileMusic, PlayCircle, Loader2, X, Trash2, AudioLines } from "lucide-react";

type Song = {
  id: number; title: string; category: string; tonality: string; lyrics: string;
  solfa_path: string; playback_path: string; author_name: string | null;
};

const CATEGORIES = ["Cantique", "Chorale", "Louange", "Adoration", "Fete", "Divers"];
const TONALITIES = ["", "Do", "Do#", "Ré", "Ré#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];

export default function ChantsPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<Song | null>(null);

  const [title, setTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Divers");
  const [tonality, setTonality] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [zoom, setZoom] = useState(false);
  const [solfaPath, setSolfaPath] = useState("");
  const [playbackPath, setPlaybackPath] = useState("");
  const [uploading, setUploading] = useState(false);
  const solfaRef = useRef<HTMLInputElement>(null);
  const playbackRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    const res = await fetch(`/api/songs?${params}`);
    const { songs } = await res.json();
    setSongs(songs || []);
  }, [q, category]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  async function uploadToApi(file: File) {
    const sent = await sendFile(file);
    return sent ? sent.url : null;
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>, target: "solfa" | "playback") {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadToApi(file);
      if (target === "solfa") setSolfaPath(url || "");
      else setPlaybackPath(url || "");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function saveSong() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category: newCategory, tonality, lyrics, solfa_path: solfaPath, playback_path: playbackPath }),
      });
      if (res.ok) {
        setShowForm(false);
        setTitle(""); setLyrics(""); setSolfaPath(""); setPlaybackPath(""); setTonality(""); setNewCategory("Divers");
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteSong(id: number) {
    if (!confirm("Supprimer ce chant ?")) return;
    await fetch(`/api/songs/${id}`, { method: "DELETE" });
    setViewing(null);
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Chants de la chorale</h1>
          <p className="text-sm text-slate-400">{songs.length} chant(s) au répertoire</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary !py-2">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? "Fermer" : "Ajouter un chant"}
        </button>
      </div>

      {showForm && (
        <div className="card space-y-3 p-4">
          <input className="input" placeholder="Titre du chant *" value={title} onChange={e => setTitle(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <select className="input" value={newCategory} onChange={e => setNewCategory(e.target.value)}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
            <select className="input" value={tonality} onChange={e => setTonality(e.target.value)}>
              {TONALITIES.map(t => <option key={t} value={t}>{t || "— Tonalité —"}</option>)}
            </select>
          </div>
          <textarea className="input resize-none" rows={3} placeholder="Paroles ou notes (optionnel)" value={lyrics} onChange={e => setLyrics(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={() => solfaRef.current?.click()} className="btn-ghost">
              <FileMusic size={16} className={solfaPath ? "text-emerald-500" : "text-slate-400"} />
              {solfaPath ? "Solfa ajoutée ✓" : "Ajouter la solfa (image/PDF)"}
            </button>
            <button onClick={() => playbackRef.current?.click()} className="btn-ghost">
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <AudioLines size={16} className={playbackPath ? "text-emerald-500" : "text-slate-400"} />}
              {playbackPath ? "Playback ajouté ✓" : "Ajouter le playback (audio)"}
            </button>
          </div>
          <button onClick={saveSong} className="btn-primary w-full" disabled={saving || !title.trim()}>
            {saving && <Loader2 size={16} className="animate-spin" />} Enregistrer le chant
          </button>
          <input ref={solfaRef} type="file" accept="image/*,application/pdf" hidden onChange={e => onUpload(e, "solfa")} />
          <input ref={playbackRef} type="file" accept="audio/*" hidden onChange={e => onUpload(e, "playback")} />
        </div>
      )}

      <div className="card flex flex-wrap gap-3 p-3">
        <div className="relative min-w-[180px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-9" placeholder="Rechercher un chant…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-44" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">Toutes catégories</option>
          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>

      {songs.length === 0 && (
        <div className="card p-10 text-center text-slate-400">
          <FileMusic className="mx-auto mb-3" size={32} />
          Aucun chant trouvé. Ajoutez votre premier chant !
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {songs.map(song => (
          <button key={song.id} onClick={() => setViewing(song)}
            className="card flex min-w-0 items-center gap-4 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-400 text-white">
              <FileMusic size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-800">{song.title}</p>
              <p className="truncate text-xs text-slate-400">
                {song.category}{song.tonality ? ` • ${song.tonality}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 gap-1 text-slate-300">
              {song.solfa_path && <FileMusic size={16} className="text-brand-400" />}
              {song.playback_path && <PlayCircle size={16} className="text-rose-400" />}
            </div>
          </button>
        ))}
      </div>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6" onClick={() => setViewing(null)}>
          <div className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-b-none p-5 sm:rounded-2xl" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-800">{viewing.title}</h2>
                <p className="text-sm text-slate-400">{viewing.category}{viewing.tonality ? ` • Tonalité : ${viewing.tonality}` : ""}</p>
              </div>
              <button onClick={() => setViewing(null)} className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button>
            </div>

            {viewing.playback_path && (
              <audio src={viewing.playback_path} controls className="mb-4 w-full" />
            )}

            {viewing.solfa_path && (
              viewing.solfa_path.endsWith(".pdf") ? (
                <object data={viewing.solfa_path} type="application/pdf" className="mb-4 h-96 w-full rounded-xl border border-slate-200">
                  <a href={viewing.solfa_path} target="_blank" className="text-brand-600 underline">Ouvrir la solfa (PDF)</a>
                </object>
              ) : (
                <>
<button type="button" onClick={() => setZoom(true)} aria-label="Agrandir la solfa" className="mb-4 block w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={viewing.solfa_path} alt={`Solfa ${viewing.title}`} className="w-full cursor-zoom-in rounded-xl border border-slate-200" />
                </button>
                {zoom && <Lightbox images={[viewing.solfa_path]} start={0} onClose={() => setZoom(false)} />}
                </>
              )
            )}

            {viewing.lyrics && (
              <pre className="mb-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{viewing.lyrics}</pre>
            )}

            {!viewing.solfa_path && !viewing.playback_path && !viewing.lyrics && (
              <p className="mb-4 text-center text-sm text-slate-400">Aucune solfa, playback ni paroles pour ce chant.</p>
            )}

            <button onClick={() => deleteSong(viewing.id)}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-red-500 hover:bg-red-50">
              <Trash2 size={15} /> Supprimer le chant
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
