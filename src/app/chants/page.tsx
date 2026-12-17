"use client";
import Lightbox from "@/components/Lightbox";
import { sendFile } from "@/lib/upload-client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, FileMusic, PlayCircle, Loader2, X, Trash2, AudioLines, Pencil } from "lucide-react";

type Song = {
  id: number; title: string; category: string; tonality: string; lyrics: string;
  solfa_path: string; playback_path: string; author_name: string | null; created_by: number | null;
};
type Me = { id: number; role: string };

const CATEGORIES = ["Noël", "Pâques", "Pentecôte", "Nouvel an", "Ascension", "Fidirana", "Fifonana", "Fanatitra", "Autre"];
const TONALITIES = ["", "Do", "Do#", "Ré", "Ré#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];

const MAX_BYTES = 50 * 1024 * 1024;
const SOLFA_EXT = /\.(jpe?g|png|gif|webp|pdf)$/i;
const AUDIO_EXT = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|weba|mp4)$/i;

// Tri alphabétique français : sans tenir compte des accents ni des majuscules
const collator = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const letterOf = (title: string) => {
  const c = norm(title.trim()).charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
};

export default function ChantsPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<Song | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [tonality, setTonality] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [zoom, setZoom] = useState(false);
  const [solfaPath, setSolfaPath] = useState("");
  const [playbackPath, setPlaybackPath] = useState("");
  const [uploading, setUploading] = useState<"solfa" | "playback" | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const solfaRef = useRef<HTMLInputElement>(null);
  const playbackRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [songsRes, meRes] = await Promise.all([fetch("/api/songs"), fetch("/api/auth/me")]);
      const { songs } = await songsRes.json();
      const { user } = await meRes.json();
      setSongs(songs || []);
      setMe(user ? { id: user.id, role: user.role } : null);
    } catch {}
  }, []);
  useEffect(() => { load(); }, [load]);

  const canManage = (s: Song) => !!me && (me.role === "admin" || s.created_by === me.id);

  // Catégories proposées dans le filtre : la liste officielle + d'éventuelles anciennes catégories encore utilisées
  const filterCategories = useMemo(() => {
    const extra = [...new Set(songs.map(s => s.category))].filter(c => c && !CATEGORIES.includes(c)).sort((a, b) => collator.compare(a, b));
    return [...CATEGORIES, ...extra];
  }, [songs]);

  // Liste filtrée, triée de A à Z et regroupée par lettre
  const groups = useMemo(() => {
    const nq = norm(q.trim());
    const list = songs
      .filter(s => !category || s.category === category)
      .filter(s => !nq || norm(s.title).includes(nq) || norm(s.lyrics || "").includes(nq))
      .sort((a, b) => collator.compare(a.title, b.title));
    const map = new Map<string, Song[]>();
    for (const s of list) {
      const l = letterOf(s.title);
      if (!map.has(l)) map.set(l, []);
      map.get(l)!.push(s);
    }
    return { total: list.length, sections: [...map.entries()].sort(([a], [b]) => (a === "#" ? -1 : b === "#" ? 1 : a.localeCompare(b))) };
  }, [songs, q, category]);

  function resetForm() {
    setEditingId(null);
    setTitle(""); setLyrics(""); setSolfaPath(""); setPlaybackPath(""); setTonality(""); setNewCategory("");
    setUploadError(""); setSaveError("");
  }

  function openNew() {
    resetForm();
    setShowForm(true);
  }

  function closeForm() {
    resetForm();
    setShowForm(false);
  }

  function openEdit(song: Song) {
    resetForm();
    setEditingId(song.id);
    setTitle(song.title); setNewCategory(song.category); setTonality(song.tonality || "");
    setLyrics(song.lyrics || ""); setSolfaPath(song.solfa_path || ""); setPlaybackPath(song.playback_path || "");
    setViewing(null);
    setZoom(false);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>, target: "solfa" | "playback") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError("");
    if (!(target === "solfa" ? SOLFA_EXT : AUDIO_EXT).test(file.name)) {
      setUploadError(target === "solfa"
        ? "Format non accepté pour la solfa. Utilisez une image (JPG, PNG, WEBP) ou un PDF."
        : "Format audio non accepté. Utilisez MP3, M4A, WAV, OGG, AAC ou FLAC.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError(`Ce fichier fait ${Math.round(file.size / 1048576)} Mo, le maximum est 50 Mo. ${
        target === "playback" ? "Convertissez-le en MP3 pour le réduire." : "Réduisez la taille de l'image ou du PDF."}`);
      return;
    }
    setUploading(target);
    try {
      const sent = await sendFile(file);
      if (!sent) {
        setUploadError("L'envoi a échoué (connexion coupée ?). Réessayez.");
        return;
      }
      if (target === "solfa") setSolfaPath(sent.url);
      else setPlaybackPath(sent.url);
    } finally {
      setUploading(null);
    }
  }

  async function saveSong() {
    if (!title.trim() || !newCategory || uploading) return;
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch(editingId ? `/api/songs/${editingId}` : "/api/songs", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category: newCategory, tonality, lyrics, solfa_path: solfaPath, playback_path: playbackPath }),
      });
      if (res.ok) {
        closeForm();
        await load();
      } else {
        const d = await res.json().catch(() => null);
        setSaveError(d?.error || "Enregistrement impossible");
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteSong(song: Song) {
    if (!confirm(`Supprimer « ${song.title} » ?\nIl sera aussi retiré des programmes et ses fichiers seront effacés.`)) return;
    const res = await fetch(`/api/songs/${song.id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      alert(d?.error || "Suppression impossible");
      return;
    }
    setViewing(null);
    setZoom(false);
    await load();
  }

  // La catégorie d'un ancien chant reste proposée quand on le modifie
  const formCategories = !newCategory || CATEGORIES.includes(newCategory) ? CATEGORIES : [...CATEGORIES, newCategory];
  const filtering = !!q.trim() || !!category;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Chants de la chorale</h1>
          <p className="text-sm text-slate-400">
            {groups.total} chant(s) {filtering ? "trouvé(s)" : "au répertoire"} · classés de A à Z
          </p>
        </div>
        <button onClick={() => (showForm ? closeForm() : openNew())} className="btn-primary !py-2">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? "Fermer" : "Ajouter un chant"}
        </button>
      </div>

      {showForm && (
        <div className="card space-y-3 p-4">
          {editingId && <p className="text-sm font-semibold text-brand-600">Modifier le chant</p>}
          <input className="input" placeholder="Titre du chant *" value={title} onChange={e => setTitle(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <select className="input" value={newCategory} onChange={e => setNewCategory(e.target.value)}>
              <option value="" disabled>— Catégorie * —</option>
              {formCategories.map(c => <option key={c}>{c}</option>)}
            </select>
            <select className="input" value={tonality} onChange={e => setTonality(e.target.value)}>
              {TONALITIES.map(t => <option key={t} value={t}>{t || "— Tonalité —"}</option>)}
            </select>
          </div>
          <textarea className="input resize-none" rows={3} placeholder="Paroles ou notes (optionnel)" value={lyrics} onChange={e => setLyrics(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex gap-2">
                <button type="button" onClick={() => solfaRef.current?.click()} disabled={uploading !== null} className="btn-ghost min-w-0 flex-1">
                  {uploading === "solfa" ? <Loader2 size={16} className="animate-spin" /> : <FileMusic size={16} className={solfaPath ? "text-emerald-500" : "text-slate-400"} />}
                  {uploading === "solfa" ? "Envoi en cours…" : solfaPath ? "Solfa ajoutée ✓" : "Ajouter la solfa (image/PDF)"}
                </button>
                {solfaPath && uploading === null && (
                  <button type="button" onClick={() => setSolfaPath("")} aria-label="Retirer la solfa" className="rounded-xl px-2 text-slate-400 hover:bg-red-50 hover:text-red-500"><X size={16} /></button>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400">JPG, PNG, WEBP ou PDF · 50 Mo maximum</p>
            </div>
            <div>
              <div className="flex gap-2">
                <button type="button" onClick={() => playbackRef.current?.click()} disabled={uploading !== null} className="btn-ghost min-w-0 flex-1">
                  {uploading === "playback" ? <Loader2 size={16} className="animate-spin" /> : <AudioLines size={16} className={playbackPath ? "text-emerald-500" : "text-slate-400"} />}
                  {uploading === "playback" ? "Envoi en cours…" : playbackPath ? "Playback ajouté ✓" : "Ajouter le playback (audio)"}
                </button>
                {playbackPath && uploading === null && (
                  <button type="button" onClick={() => setPlaybackPath("")} aria-label="Retirer le playback" className="rounded-xl px-2 text-slate-400 hover:bg-red-50 hover:text-red-500"><X size={16} /></button>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400">MP3, M4A, WAV, OGG, AAC ou FLAC · 50 Mo maximum</p>
            </div>
          </div>
          {uploading && <p className="text-sm text-amber-600">Envoi du fichier en cours, patientez avant d&apos;enregistrer. Un fichier lourd peut prendre une minute.</p>}
          {uploadError && <p className="text-sm text-red-500">{uploadError}</p>}
          {saveError && <p className="text-sm text-red-500">{saveError}</p>}
          <button onClick={saveSong} className="btn-primary w-full" disabled={saving || uploading !== null || !title.trim() || !newCategory}>
            {saving && <Loader2 size={16} className="animate-spin" />} {editingId ? "Enregistrer les modifications" : "Enregistrer le chant"}
          </button>
          <input ref={solfaRef} type="file" accept="image/*,application/pdf" hidden onChange={e => onUpload(e, "solfa")} />
          <input ref={playbackRef} type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.aac,.flac" hidden onChange={e => onUpload(e, "playback")} />
        </div>
      )}

      <div className="card flex flex-wrap gap-3 p-3">
        <div className="relative min-w-[180px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-9" placeholder="Rechercher un chant…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-48" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">Toutes catégories</option>
          {filterCategories.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>

      {groups.total === 0 && (
        <div className="card p-10 text-center text-slate-400">
          <FileMusic className="mx-auto mb-3" size={32} />
          {filtering ? "Aucun chant ne correspond à votre recherche." : "Aucun chant trouvé. Ajoutez votre premier chant !"}
        </div>
      )}

      {groups.sections.map(([letter, list]) => (
        <section key={letter} className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-brand-600">{letter}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map(song => (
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
        </section>
      ))}

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6" onClick={() => { setViewing(null); setZoom(false); }}>
          <div className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-b-none p-5 sm:rounded-2xl" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-800">{viewing.title}</h2>
                <p className="text-sm text-slate-400">
                  {viewing.category}{viewing.tonality ? ` • Tonalité : ${viewing.tonality}` : ""}
                  {viewing.author_name ? ` • ajouté par ${viewing.author_name}` : ""}
                </p>
              </div>
              <button onClick={() => { setViewing(null); setZoom(false); }} aria-label="Fermer" className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button>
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

            {canManage(viewing) && (
              <div className="flex flex-wrap gap-2">
                <button onClick={() => openEdit(viewing)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50">
                  <Pencil size={15} /> Modifier le chant
                </button>
                <button onClick={() => deleteSong(viewing)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-red-500 hover:bg-red-50">
                  <Trash2 size={15} /> Supprimer le chant
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
