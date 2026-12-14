"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, Trash2, Search, Loader2, X, FileMusic } from "lucide-react";

type Song = { id: number; title: string; category: string; tonality: string; lyrics: string };
type ScheduleItem = {
  id: number; song_id: number; event_date: string; event_name: string; note: string;
  song_title: string; category: string; tonality: string;
};

export default function GestionPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"repertoire" | "planning">("planning");

  const [songId, setSongId] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventName, setEventName] = useState("");

  const load = useCallback(async () => {
    const [songsRes, schedRes] = await Promise.all([
      fetch("/api/songs"), fetch("/api/schedule?upcoming=1"),
    ]);
    const { songs } = await songsRes.json();
    const { schedule } = await schedRes.json();
    setSongs(songs || []);
    setSchedule(schedule || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(s =>
      s.title.toLowerCase().includes(q) || (s.lyrics || "").toLowerCase().includes(q)
    );
  }, [songs, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, Song[]>();
    for (const s of filtered) {
      if (!map.has(s.category)) map.set(s.category, []);
      map.get(s.category)!.push(s);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = schedule.filter(s => s.event_date >= today);
  const past = schedule.filter(s => s.event_date < today);

  async function addToSchedule() {
    if (!songId || !eventDate) return;
    setSaving(true);
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song_id: Number(songId), event_date: eventDate, event_name: eventName }),
      });
      if (res.ok) {
        setShowForm(false);
        setSongId(""); setEventDate(""); setEventName("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function removeFromSchedule(id: number) {
    if (!confirm("Retirer ce chant du programme ?")) return;
    await fetch(`/api/schedule/${id}`, { method: "DELETE" });
    await load();
  }

  function formatDate(d: string) {
    return new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Gestion des chants</h1>
          <p className="text-sm text-slate-400">Répertoire, filtres et programme des cultes</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary !py-2">
          {showForm ? <X size={16} /> : <Plus size={16} />} Programmer un chant
        </button>
      </div>

      <div className="grid grid-cols-2 rounded-xl bg-slate-200/60 p-1">
        <button onClick={() => setTab("planning")}
          className={`rounded-lg py-2 text-sm font-semibold transition ${tab === "planning" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>
          À chanter prochainement ({upcoming.length})
        </button>
        <button onClick={() => setTab("repertoire")}
          className={`rounded-lg py-2 text-sm font-semibold transition ${tab === "repertoire" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>
          Répertoire ({songs.length})
        </button>
      </div>

      {showForm && (
        <div className="card space-y-3 p-4">
          <select className="input" value={songId} onChange={e => setSongId(e.target.value)}>
            <option value="">Choisir un chant *</option>
            {songs.map(s => <option key={s.id} value={s.id}>{s.title} ({s.category})</option>)}
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="date" className="input" value={eventDate} min={today} onChange={e => setEventDate(e.target.value)} />
            <input className="input" placeholder="Occasion (culte, mariage…)" value={eventName} onChange={e => setEventName(e.target.value)} />
          </div>
          <button onClick={addToSchedule} className="btn-primary w-full" disabled={saving || !songId || !eventDate}>
            {saving && <Loader2 size={16} className="animate-spin" />} Ajouter au programme
          </button>
        </div>
      )}

      {tab === "planning" && (
        <div className="space-y-3">
          {upcoming.length === 0 && (
            <div className="card p-10 text-center text-slate-400">
              <CalendarDays className="mx-auto mb-3" size={32} />
              Aucun chant programmé pour les prochaines dates.
            </div>
          )}
          {upcoming.map(item => (
            <div key={item.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                    <CalendarDays size={12} /> {formatDate(item.event_date)}
                  </p>
                  <p className="mt-2 truncate font-semibold text-slate-800">{item.song_title}</p>
                  <p className="text-sm text-slate-400">
                    {item.event_name || "Culte"} • {item.category}{item.tonality ? ` • ${item.tonality}` : ""}
                  </p>
                </div>
                <button onClick={() => removeFromSchedule(item.id)} className="rounded-lg p-2 text-red-400 hover:bg-red-50 hover:text-red-500">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
          {past.length > 0 && (
            <details className="card p-4">
              <summary className="cursor-pointer text-sm font-semibold text-slate-500">Chants déjà chantés ({past.length})</summary>
              <div className="mt-3 space-y-2">
                {past.map(item => (
                  <div key={item.id} className="flex items-center justify-between text-sm text-slate-500">
                    <span>{formatDate(item.event_date)} — {item.song_title}</span>
                    <button onClick={() => removeFromSchedule(item.id)} className="text-red-400 hover:text-red-500"><Trash2 size={14} /></button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {tab === "repertoire" && (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center gap-3 p-3">
            <Search size={16} className="text-slate-400" />
            <input
              className="input min-w-[200px] flex-1"
              placeholder="Filtrer par titre ou paroles…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <span className="ml-auto text-xs text-slate-400">{filtered.length} résultat(s)</span>
          </div>

          {grouped.length === 0 && (
            <div className="card p-10 text-center text-slate-400">
              <FileMusic className="mx-auto mb-3" size={32} />
              Aucun chant ne correspond à ce filtre (titre ou paroles).
            </div>
          )}

          {grouped.map(([cat, list]) => (
            <div key={cat} className="card p-4">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-600">{cat} ({list.length})</h2>
              <div className="space-y-1">
                {list.map(s => (
                  <div key={s.id} className="flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-slate-50">
                    <FileMusic size={16} className="shrink-0 text-brand-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-800">{s.title}</p>
                      {s.tonality && <p className="text-xs text-slate-400">Tonalité : {s.tonality}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
