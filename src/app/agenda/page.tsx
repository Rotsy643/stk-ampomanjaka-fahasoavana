"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, X, Loader2, MapPin, Clock } from "lucide-react";

type Event = {
  id: number; title: string; date: string; end_date: string; time: string;
  location: string; note: string; created_by: number;
};
type Me = { id: number; role: string };
type Form = Omit<Event, "id" | "created_by"> & { id?: number };

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
// Date du jour à Madagascar (AAAA-MM-JJ)
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Indian/Antananarivo" });
const short = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default function AgendaPage() {
  const [year, setYear] = useState(() => Number(today().slice(0, 4)));
  const [month, setMonth] = useState(() => Number(today().slice(5, 7)) - 1);
  const [view, setView] = useState<"month" | "year">("month");
  const [selected, setSelected] = useState<string | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/events?year=${year}`);
      if (!res.ok) return;
      const data = await res.json();
      setEvents(data.events);
      setMe(data.me);
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => { load(); }, [load]);

  function move(step: number) {
    setSelected(null);
    if (view === "year") return setYear(year + step);
    const d = new Date(year, month + step, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  const on = (day: string) => events.filter(e => e.date <= day && e.end_date >= day);
  const inMonth = (m: number) => events.filter(e => e.date <= iso(year, m, 31) && e.end_date >= iso(year, m, 1));
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const canChange = (e: Event) => !!me && (me.role === "admin" || me.id === e.created_by);

  function add() {
    const date = selected || (today().startsWith(iso(year, month, 1).slice(0, 7)) ? today() : iso(year, month, 1));
    setError("");
    setForm({ title: "", date, end_date: date, time: "", location: "", note: "" });
  }

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, init);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Une erreur est survenue. Réessayez.");
        return;
      }
      setForm(null);
      await load();
    } catch {
      setError("Pas de connexion. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const save = () => form && send(form.id ? `/api/events/${form.id}` : "/api/events", {
    method: form.id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });

  function remove(e: Event) {
    if (window.confirm(`Supprimer « ${e.title} » ?`)) send(`/api/events/${e.id}`, { method: "DELETE" });
  }

  const card = (e: Event) => (
    <li key={e.id} className="card flex gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-brand-600">
          {short(e.date)}{e.end_date !== e.date && ` au ${short(e.end_date)}`}
        </p>
        <p className="font-semibold text-slate-800">{e.title}</p>
        {e.time && <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><Clock size={14} /> {e.time}</p>}
        {e.location && <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={14} /> {e.location}</p>}
        {e.note && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{e.note}</p>}
      </div>
      {canChange(e) && (
        <div className="flex shrink-0 items-start gap-1">
          <button type="button" aria-label="Modifier" onClick={() => { setError(""); setForm({ ...e }); }} className="rounded-lg p-2 text-slate-400 hover:text-brand-600"><Pencil size={16} /></button>
          <button type="button" aria-label="Supprimer" onClick={() => remove(e)} disabled={busy} className="rounded-lg p-2 text-slate-400 hover:text-rose-500"><Trash2 size={16} /></button>
        </div>
      )}
    </li>
  );

  const shown = selected ? on(selected) : inMonth(month);
  const field = (label: string, key: keyof Form, type = "text") => form && (
    <label className="block text-sm font-medium text-slate-600">
      {label}
      <input type={type} className="input mt-1" value={String(form[key] ?? "")}
        onChange={ev => {
          const value = ev.target.value;
          // La date de fin suit la date de début si elle tombe avant
          setForm({ ...form, [key]: value, ...(key === "date" && form.end_date < value ? { end_date: value } : {}) });
        }} />
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-800">Agenda</h1>
        <button type="button" onClick={add} className="btn-primary !py-2"><Plus size={16} /> Ajouter</button>
      </div>

      <div className="flex gap-2">
        {(["month", "year"] as const).map(v => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); setSelected(null); }}
            className={`btn-ghost !py-2 ${view === v ? "!border-brand-400 !bg-brand-50 !text-brand-700" : "text-slate-600"}`}>
            {v === "month" ? "Mois" : "Toute l'année"}
          </button>
        ))}
      </div>

      <div className="card p-3">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Précédent" onClick={() => move(-1)} className="rounded-lg p-2"><ChevronLeft size={20} /></button>
          <p className="font-semibold text-slate-800">{view === "month" ? `${MONTHS[month]} ${year}` : year}</p>
          <button type="button" aria-label="Suivant" onClick={() => move(1)} className="rounded-lg p-2"><ChevronRight size={20} /></button>
        </div>
        {view === "month" && (
          <div className="mt-2 grid grid-cols-7 gap-1 text-center">
            {DAYS.map(d => <p key={d} className="text-xs text-slate-400">{d}</p>)}
            {Array.from({ length: offset }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length }, (_, i) => {
              const day = iso(year, month, i + 1);
              const busyDay = on(day).length > 0;
              const active = selected === day;
              return (
                <button key={day} type="button" aria-pressed={active} aria-label={`${short(day)}${busyDay ? ", événement" : ""}`}
                  onClick={() => setSelected(active ? null : day)}
                  className={`flex h-11 flex-col items-center justify-center rounded-lg text-sm ${active ? "bg-brand-600 text-white" : day === today() ? "border border-brand-500 font-bold text-brand-600" : "text-slate-700"}`}>
                  {i + 1}
                  <span className={`h-1.5 w-1.5 rounded-full ${busyDay ? (active ? "bg-white" : "bg-brand-500") : "bg-transparent"}`} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && !form && <p className="text-sm text-rose-500">{error}</p>}

      {loading ? <div className="skeleton h-24 w-full" /> : view === "month" ? (
        shown.length ? <ul className="space-y-3">{shown.map(card)}</ul>
          : <p className="card p-6 text-center text-sm text-slate-400">Rien de prévu {selected ? "ce jour-là" : "ce mois-ci"}.</p>
      ) : events.length ? (
        MONTHS.map((name, m) => inMonth(m).length > 0 && (
          <section key={name} className="space-y-3">
            <h2 className="font-semibold text-slate-700">{name}</h2>
            <ul className="space-y-3">{inMonth(m).map(card)}</ul>
          </section>
        ))
      ) : <p className="card p-6 text-center text-sm text-slate-400">Aucun programme pour {year}. Touchez « Ajouter » pour commencer.</p>}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div role="dialog" aria-modal="true" className="card max-h-[85vh] w-full max-w-md space-y-3 overflow-y-auto p-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">{form.id ? "Modifier l'événement" : "Nouvel événement"}</p>
              <button type="button" aria-label="Fermer" onClick={() => setForm(null)} className="rounded-lg p-1"><X size={18} /></button>
            </div>
            {field("Titre", "title")}
            <div className="grid grid-cols-2 gap-2">
              {field("Début", "date", "date")}
              {field("Fin", "end_date", "date")}
            </div>
            {field("Heure (facultatif)", "time", "time")}
            {field("Lieu (facultatif)", "location")}
            <label className="block text-sm font-medium text-slate-600">
              Note (facultatif)
              <textarea rows={3} className="input mt-1 resize-none" value={form.note} onChange={ev => setForm({ ...form, note: ev.target.value })} />
            </label>
            {error && <p className="text-sm text-rose-500">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className="btn-ghost !py-2">Annuler</button>
              <button type="button" onClick={save} disabled={busy} className="btn-primary !py-2">
                {busy && <Loader2 size={16} className="animate-spin" />} Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
