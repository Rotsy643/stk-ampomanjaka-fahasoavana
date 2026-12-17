"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, Trash2, Search, Loader2, X, FileMusic, FileText } from "lucide-react";

type Song = { id: number; title: string; category: string; tonality: string; lyrics: string; solfa_path: string; playback_path: string };

// Même ordre des catégories que sur la page Chants ; chants classés de A à Z (accents ignorés)
const CATEGORY_ORDER = ["Noël", "Pâques", "Pentecôte", "Nouvel an", "Ascension", "Fidirana", "Fifonana", "Rakitra", "Autre"];
const collator = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type ScheduleItem = {
  id: number; song_id: number; event_date: string; event_name: string; note: string;
  song_title: string; category: string; tonality: string;
};
type EventGroup = { key: string; date: string; name: string; items: ScheduleItem[] };

const eventKey = (date: string, name: string) => `${date}|${name.trim().toLowerCase()}`;

export default function GestionPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"repertoire" | "planning">("planning");

  const [picked, setPicked] = useState<number[]>([]);
  const [pickSearch, setPickSearch] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventName, setEventName] = useState("");
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  const load = useCallback(async () => {
    const [songsRes, schedRes, meRes] = await Promise.all([
      fetch("/api/songs"), fetch("/api/schedule"), fetch("/api/auth/me"),
    ]);
    const { songs } = await songsRes.json();
    const { schedule } = await schedRes.json();
    const { user } = await meRes.json();
    setSongs(songs || []);
    setSchedule(schedule || []);
    setIsAdmin(user?.role === "admin");
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = norm(search.trim());
    if (!q) return songs;
    return songs.filter(s =>
      norm(s.title).includes(q) || norm(s.lyrics || "").includes(q)
    );
  }, [songs, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, Song[]>();
    for (const s of [...filtered].sort((a, b) => collator.compare(a.title, b.title))) {
      if (!map.has(s.category)) map.set(s.category, []);
      map.get(s.category)!.push(s);
    }
    const rank = (c: string) => (CATEGORY_ORDER.includes(c) ? CATEGORY_ORDER.indexOf(c) : CATEGORY_ORDER.length);
    return [...map.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || collator.compare(a[0], b[0]));
  }, [filtered]);

  const today = new Date().toISOString().slice(0, 10);
  // Un événement = une date + une occasion ; ses chants sont dans l'ordre où ils ont été programmés
  const groups = useMemo(() => {
    const map = new Map<string, EventGroup>();
    for (const it of schedule) {
      const k = eventKey(it.event_date, it.event_name || "");
      if (!map.has(k)) map.set(k, { key: k, date: it.event_date, name: it.event_name || "", items: [] });
      map.get(k)!.items.push(it);
    }
    const all = [...map.values()];
    for (const g of all) g.items.sort((a, b) => a.id - b.id);
    return all;
  }, [schedule]);
  const upcoming = groups.filter(g => g.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = groups.filter(g => g.date < today).sort((a, b) => b.date.localeCompare(a.date));

  // Chants déjà au programme de l'événement en cours de saisie
  const already = useMemo(() => {
    if (!eventDate) return new Set<number>();
    const k = eventKey(eventDate, eventName);
    return new Set(schedule.filter(s => eventKey(s.event_date, s.event_name || "") === k).map(s => s.song_id));
  }, [schedule, eventDate, eventName]);

  const pickList = useMemo(() => {
    const q = pickSearch.trim().toLowerCase();
    return q ? songs.filter(s => s.title.toLowerCase().includes(q)) : songs;
  }, [songs, pickSearch]);

  function togglePick(id: number) {
    setPicked(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  function openFormFor(g?: EventGroup) {
    setError("");
    setPicked([]);
    setPickSearch("");
    setEventDate(g ? g.date : "");
    setEventName(g ? g.name : "");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function addToSchedule() {
    if (!picked.length || !eventDate) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song_ids: picked, event_date: eventDate, event_name: eventName }),
      });
      if (res.ok) {
        setShowForm(false);
        setPicked([]); setEventDate(""); setEventName(""); setPickSearch("");
        setTab("planning");
        await load();
      } else {
        const d = await res.json().catch(() => null);
        setError(d?.error || "Programmation impossible");
      }
    } finally {
      setSaving(false);
    }
  }

  async function removeSong(id: number) {
    if (!confirm("Retirer ce chant du programme ?")) return;
    await fetch(`/api/schedule/${id}`, { method: "DELETE" });
    await load();
  }

  async function removeEvent(g: EventGroup) {
    if (!confirm(`Supprimer tout le programme « ${g.name || "Culte"} » (${g.items.length} chant(s)) ?`)) return;
    await Promise.all(g.items.map(it => fetch(`/api/schedule/${it.id}`, { method: "DELETE" })));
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
        <button onClick={() => (showForm ? setShowForm(false) : openFormFor())} className="btn-primary !py-2">
          {showForm ? <X size={16} /> : <Plus size={16} />} Programmer des chants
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
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="date" className="input" value={eventDate} min={today} onChange={e => setEventDate(e.target.value)} />
            <input className="input" placeholder="Occasion (culte, mariage…)" value={eventName} onChange={e => setEventName(e.target.value)} />
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">
              Chants du programme <span className="font-normal text-slate-400">— touchez les chants dans l&apos;ordre où ils seront chantés</span>
            </p>
            <input className="input mb-2" placeholder="Chercher un chant…" value={pickSearch} onChange={e => setPickSearch(e.target.value)} />
            <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
              {pickList.length === 0 && <p className="p-3 text-center text-sm text-slate-400">Aucun chant trouvé.</p>}
              {pickList.map(s => {
                const idx = picked.indexOf(s.id);
                const done = already.has(s.id);
                return (
                  <button key={s.id} type="button" disabled={done} onClick={() => togglePick(s.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition disabled:opacity-40 ${idx >= 0 ? "bg-brand-50" : "hover:bg-slate-50"}`}>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${idx >= 0 ? "bg-brand-600 text-white" : "border border-slate-300 text-slate-300"}`}>
                      {idx >= 0 ? idx + 1 : "·"}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{s.title}</span>
                    <span className="shrink-0 text-xs text-slate-400">{done ? "déjà au programme" : s.category}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <button onClick={addToSchedule} className="btn-primary w-full" disabled={saving || picked.length === 0 || !eventDate}>
            {saving && <Loader2 size={16} className="animate-spin" />} Programmer {picked.length > 0 ? `${picked.length} chant${picked.length > 1 ? "s" : ""}` : "les chants"}
          </button>
        </div>
      )}

      {tab === "planning" && (
        <div className="space-y-3">
          {upcoming.length === 0 && (
            <div className="card p-10 text-center text-slate-400">
              <CalendarDays className="mx-auto mb-3" size={32} />
              Aucun programme pour les prochaines dates. Utilisez « Programmer des chants ».
            </div>
          )}
          {upcoming.map(g => (
            <div key={g.key} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                    <CalendarDays size={12} /> {formatDate(g.date)}
                  </p>
                  <p className="mt-2 truncate font-semibold text-slate-800">{g.name || "Culte"}</p>
                  <p className="text-sm text-slate-400">{g.items.length} chant{g.items.length > 1 ? "s" : ""}</p>
                </div>
                {isAdmin && (
                  <button onClick={() => removeEvent(g)} aria-label="Supprimer tout le programme" className="rounded-lg p-2 text-red-400 hover:bg-red-50 hover:text-red-500">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <ol className="mt-3 space-y-1">
                {g.items.map((item, i) => (
                  <li key={item.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-slate-50">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{item.song_title}</p>
                      <p className="text-xs text-slate-400">{item.category}{item.tonality ? ` • ${item.tonality}` : ""}</p>
                    </div>
                    {isAdmin && (
                      <button onClick={() => removeSong(item.id)} aria-label="Retirer ce chant" className="text-slate-300 hover:text-red-500"><X size={15} /></button>
                    )}
                  </li>
                ))}
              </ol>
              <button onClick={() => openFormFor(g)} className="mt-3 text-sm font-semibold text-brand-600">+ Ajouter des chants à ce programme</button>
            </div>
          ))}
          {past.length > 0 && (
            <details className="card p-4">
              <summary className="cursor-pointer text-sm font-semibold text-slate-500">Programmes passés ({past.length})</summary>
              <div className="mt-3 space-y-3">
                {past.map(g => (
                  <div key={g.key} className="text-sm text-slate-500">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{formatDate(g.date)} — {g.name || "Culte"}</span>
                      {isAdmin && <button onClick={() => removeEvent(g)} aria-label="Supprimer ce programme" className="text-red-400 hover:text-red-500"><Trash2 size={14} /></button>}
                    </div>
                    <ol className="mt-1 list-decimal pl-6">
                      {g.items.map(item => <li key={item.id}>{item.song_title}</li>)}
                    </ol>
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
                    {s.solfa_path && (
                      <a href={s.solfa_path} target="_blank" rel="noopener noreferrer"
                        title={s.solfa_path.toLowerCase().endsWith(".pdf") ? "Ouvrir le PDF du chant" : "Voir la solfa du chant"}
                        className="btn-ghost shrink-0 !px-3 !py-1.5 text-xs">
                        <FileText size={14} /> {s.solfa_path.toLowerCase().endsWith(".pdf") ? "PDF" : "Solfa"}
                      </a>
                    )}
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
