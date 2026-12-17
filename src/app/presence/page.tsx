"use client";
import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight, Loader2, Plus, Trash2, Lock, Unlock, X } from "lucide-react";
import Avatar from "@/components/Avatar";
import { addDays, formatLong } from "@/lib/saturday";

type Status = "present" | "retard" | "absent";
type Member = { id: number; name: string; voice: string; avatar: string; role: string; status: Status | null; note: string | null };
type PresenceData = { date: string; next: string; me: number; is_admin: boolean; deadline: string; members: Member[] };
type PollOption = { id: number; label: string; count: number; voters: string[] };
type Poll = {
  id: number; question: string; multiple: boolean; closed: boolean; author_name: string; created_at: string;
  can_manage: boolean; total_voters: number; my_votes: number[]; options: PollOption[];
};

const STATUS: Record<Status, { label: string; pill: string; active: string }> = {
  present: { label: "Présent", pill: "bg-emerald-100 text-emerald-700", active: "!border-emerald-500 !bg-emerald-50 !text-emerald-700" },
  retard: { label: "En retard", pill: "bg-amber-100 text-amber-700", active: "!border-amber-500 !bg-amber-50 !text-amber-700" },
  absent: { label: "Absent", pill: "bg-red-100 text-red-700", active: "!border-red-500 !bg-red-50 !text-red-700" },
};
const ORDER: Status[] = ["present", "retard", "absent"];
const JSON_HEADERS = { "Content-Type": "application/json" };

export default function PresencePage() {
  const [tab, setTab] = useState<"presence" | "sondages">("presence");
  const chip = (active: boolean) => `btn-ghost !py-1.5 !px-3 text-sm ${active ? "!border-brand-400 !bg-brand-50 !text-brand-700" : "text-slate-600"}`;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <CalendarCheck size={22} className="text-brand-600" />
        <h1 className="text-xl font-bold text-slate-800">Présence &amp; sondages</h1>
      </div>
      <div className="flex gap-2">
        <button onClick={() => setTab("presence")} className={chip(tab === "presence")}>Répétition du samedi</button>
        <button onClick={() => setTab("sondages")} className={chip(tab === "sondages")}>Sondages</button>
      </div>
      {tab === "presence" ? <PresenceTab /> : <PollsTab />}
    </div>
  );
}

/* ---------- Réponse (présent / retard / absent) ---------- */
function Editor({ initialStatus, initialNote, saving, error, onSave, onCancel }: {
  initialStatus: Status | null; initialNote: string; saving: boolean; error: string;
  onSave: (status: Status, note: string) => void; onCancel?: () => void;
}) {
  const [status, setStatus] = useState<Status | null>(initialStatus);
  const [note, setNote] = useState(initialNote);
  const needsNote = status === "absent";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {ORDER.map(s => (
          <button key={s} type="button" onClick={() => setStatus(s)}
            className={`btn-ghost !py-2 !px-4 text-sm font-semibold ${status === s ? STATUS[s].active : "text-slate-600"}`}>
            {STATUS[s].label}
          </button>
        ))}
      </div>
      {(status === "absent" || status === "retard") && (
        <input className="input" maxLength={200} value={note} onChange={e => setNote(e.target.value)}
          placeholder={status === "absent" ? "Motif de l'absence (obligatoire)" : "Motif ou heure d'arrivée prévue (facultatif)"} />
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button onClick={() => status && onSave(status, note)} disabled={saving || !status || (needsNote && !note.trim())} className="btn-primary !py-2">
          {saving && <Loader2 size={16} className="animate-spin" />} Enregistrer
        </button>
        {onCancel && <button onClick={onCancel} className="btn-ghost !py-2">Annuler</button>}
      </div>
    </div>
  );
}

function PresenceTab() {
  const [date, setDate] = useState<string | null>(null);
  const [data, setData] = useState<PresenceData | null>(null);
  const [editing, setEditing] = useState<"me" | number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (d: string | null) => {
    try {
      const res = await fetch(d ? `/api/presence?date=${d}` : "/api/presence");
      const json = await res.json();
      setData(json);
      setDate(json.date);
    } catch {}
  }, []);
  useEffect(() => { load(null); }, [load]);

  async function save(userId: number | null, status: Status, note: string) {
    if (!data) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/presence", {
        method: "PUT", headers: JSON_HEADERS,
        body: JSON.stringify({ date: data.date, status, note, ...(userId ? { user_id: userId } : {}) }),
      });
      if (res.ok) {
        setEditing(null);
        await load(data.date);
        window.dispatchEvent(new Event("presence-updated")); // met à jour le rappel
      } else {
        const d = await res.json().catch(() => null);
        setError(d?.error || "Enregistrement impossible");
      }
    } finally {
      setSaving(false);
    }
  }

  if (!data || !date) return <div className="card p-4"><div className="skeleton h-40 w-full" /></div>;

  const me = data.members.find(m => m.id === data.me);
  const isNext = data.date === data.next;
  const overdue = isNext && Date.now() > Date.parse(data.deadline);
  const deadlineText = new Date(data.deadline).toLocaleString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Indian/Antananarivo",
  }).replace(":", "h");
  const groups = [...ORDER, null].map(s => ({ s, list: data.members.filter(m => m.status === s) }));

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between p-3">
        <button onClick={() => load(addDays(data.date, -7))} aria-label="Samedi précédent" className="rounded-lg p-2 hover:bg-slate-100"><ChevronLeft size={20} /></button>
        <div className="text-center">
          <p className="font-semibold capitalize text-slate-800">{formatLong(data.date)}</p>
          <p className="text-xs text-slate-400">{isNext ? "Prochaine répétition" : data.date < data.next ? "Répétition passée" : "Répétition à venir"}</p>
        </div>
        <button onClick={() => load(addDays(data.date, 7))} aria-label="Samedi suivant" className="rounded-lg p-2 hover:bg-slate-100"><ChevronRight size={20} /></button>
      </div>
      {!isNext && <button onClick={() => load(data.next)} className="text-sm font-semibold text-brand-600">← Revenir à la prochaine répétition</button>}

      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        {ORDER.map(s => (
          <span key={s} className={`rounded-full px-3 py-1 ${STATUS[s].pill}`}>{STATUS[s].label} : {data.members.filter(m => m.status === s).length}</span>
        ))}
        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-500">Sans réponse : {data.members.filter(m => !m.status).length}</span>
      </div>

      {me && (
        <div className="card space-y-3 p-4">
          <p className="font-semibold text-slate-800">Ma réponse</p>
          {me.status && editing !== "me" ? (
            <div className="flex items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS[me.status].pill}`}>{STATUS[me.status].label}</span>
              {me.note && <span className="min-w-0 flex-1 truncate text-sm text-slate-500">{me.note}</span>}
              <button onClick={() => { setError(""); setEditing("me"); }} className="ml-auto text-sm font-semibold text-brand-600">Modifier</button>
            </div>
          ) : (
            <>
              {isNext && !me.status && (
                <p className={`text-sm font-medium ${overdue ? "text-red-500" : "text-amber-600"}`}>
                  {overdue ? `Le délai (${deadlineText}) est dépassé : répondez dès que possible.` : `Réponse attendue avant ${deadlineText}.`}
                </p>
              )}
              <Editor initialStatus={me.status} initialNote={me.note || ""} saving={saving} error={error}
                onSave={(s, n) => save(null, s, n)} onCancel={me.status ? () => setEditing(null) : undefined} />
            </>
          )}
        </div>
      )}

      {groups.filter(g => g.list.length > 0).map(({ s, list }) => (
        <div key={s ?? "none"} className="card divide-y divide-slate-100 p-2">
          <p className="px-2 py-2 text-xs font-bold uppercase tracking-wide text-slate-400">
            {s ? STATUS[s].label + (s === "present" ? "s" : s === "absent" ? "s" : "") : "Sans réponse"} ({list.length})
          </p>
          {list.map(m => (
            <div key={m.id} className="px-2 py-2.5">
              <div className="flex items-center gap-3">
                <Avatar name={m.name} src={m.avatar} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{m.name}</p>
                  {m.note && <p className="truncate text-xs text-slate-500">{m.note}</p>}
                </div>
                {m.voice && <span className="badge">{m.voice}</span>}
                {data.is_admin && m.id !== data.me && (
                  <button onClick={() => { setError(""); setEditing(editing === m.id ? null : m.id); }} className="text-xs font-semibold text-brand-600">Modifier</button>
                )}
              </div>
              {editing === m.id && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3">
                  <Editor initialStatus={m.status} initialNote={m.note || ""} saving={saving} error={error}
                    onSave={(st, n) => save(m.id, st, n)} onCancel={() => setEditing(null)} />
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------- Sondages ---------- */
function PollsTab() {
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/polls");
      const d = await res.json();
      setPolls(d.polls || []);
    } catch {
      setPolls([]);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/polls", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ question, options, multiple }) });
      if (res.ok) {
        setCreating(false); setQuestion(""); setOptions(["", ""]); setMultiple(false);
        await load();
      } else {
        const d = await res.json().catch(() => null);
        setError(d?.error || "Création impossible");
      }
    } finally {
      setSaving(false);
    }
  }

  async function vote(p: Poll, optionId: number) {
    if (p.closed) return;
    let next: number[];
    if (p.multiple) next = p.my_votes.includes(optionId) ? p.my_votes.filter(x => x !== optionId) : [...p.my_votes, optionId];
    else next = p.my_votes.includes(optionId) ? [] : [optionId];
    await fetch(`/api/polls/${p.id}/vote`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ option_ids: next }) });
    await load();
  }

  async function toggleClosed(p: Poll) {
    await fetch(`/api/polls/${p.id}`, { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify({ closed: !p.closed }) });
    await load();
  }

  async function remove(p: Poll) {
    if (!window.confirm("Supprimer ce sondage et tous ses votes ?")) return;
    await fetch(`/api/polls/${p.id}`, { method: "DELETE" });
    await load();
  }

  if (!polls) return <div className="card p-4"><div className="skeleton h-40 w-full" /></div>;

  return (
    <div className="space-y-4">
      <button onClick={() => { setCreating(!creating); setError(""); }} className="btn-primary !py-2">
        {creating ? <X size={16} /> : <Plus size={16} />} Nouveau sondage
      </button>

      {creating && (
        <div className="card space-y-3 p-4">
          <input className="input" maxLength={200} placeholder="Votre question" value={question} onChange={e => setQuestion(e.target.value)} />
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input className="input" maxLength={100} placeholder={`Réponse ${i + 1}`} value={o}
                  onChange={e => setOptions(prev => prev.map((x, j) => (j === i ? e.target.value : x)))} />
                {options.length > 2 && (
                  <button onClick={() => setOptions(prev => prev.filter((_, j) => j !== i))} aria-label="Retirer cette réponse" className="text-slate-400 hover:text-red-500"><X size={16} /></button>
                )}
              </div>
            ))}
            {options.length < 8 && (
              <button onClick={() => setOptions(prev => [...prev, ""])} className="text-sm font-semibold text-brand-600">+ Ajouter une réponse</button>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={multiple} onChange={e => setMultiple(e.target.checked)} /> Plusieurs réponses possibles
          </label>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <button onClick={create} disabled={saving} className="btn-primary w-full">
            {saving && <Loader2 size={16} className="animate-spin" />} Publier le sondage
          </button>
        </div>
      )}

      {polls.length === 0 && !creating && (
        <div className="card p-10 text-center text-slate-400">Aucun sondage pour le moment.</div>
      )}

      {polls.map(p => (
        <div key={p.id} className="card space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-slate-800">{p.question}</p>
              <p className="text-xs text-slate-400">
                {p.author_name} · {new Date(p.created_at + "Z").toLocaleDateString("fr-FR")} · {p.total_voters} participant{p.total_voters > 1 ? "s" : ""}
                {p.multiple ? " · plusieurs réponses possibles" : ""}
                {p.closed ? " · clôturé" : ""}
              </p>
            </div>
            {p.can_manage && (
              <div className="flex shrink-0 gap-1">
                <button onClick={() => toggleClosed(p)} aria-label={p.closed ? "Rouvrir" : "Clôturer"} title={p.closed ? "Rouvrir" : "Clôturer"} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                  {p.closed ? <Unlock size={16} /> : <Lock size={16} />}
                </button>
                <button onClick={() => remove(p)} aria-label="Supprimer le sondage" className="rounded-lg p-2 text-red-400 hover:bg-red-50 hover:text-red-500"><Trash2 size={16} /></button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {p.options.map(o => {
              const pct = p.total_voters ? Math.round((o.count / p.total_voters) * 100) : 0;
              const mine = p.my_votes.includes(o.id);
              return (
                <button key={o.id} onClick={() => vote(p, o.id)} disabled={p.closed}
                  className={`relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left text-sm transition ${mine ? "border-brand-500" : "border-slate-200"} ${p.closed ? "cursor-default" : "hover:border-brand-400"}`}>
                  <span className="absolute inset-y-0 left-0 bg-brand-100/70" style={{ width: `${pct}%` }} />
                  <span className="relative flex items-center gap-2">
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center border text-[10px] font-bold ${p.multiple ? "rounded" : "rounded-full"} ${mine ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"}`}>{mine ? "✓" : ""}</span>
                    <span className="min-w-0 flex-1 font-medium text-slate-800">{o.label}</span>
                    <span className="shrink-0 text-xs text-slate-500">{o.count} · {pct}%</span>
                  </span>
                </button>
              );
            })}
          </div>

          {p.total_voters > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-xs font-semibold text-slate-500">Voir qui a voté quoi</summary>
              <ul className="mt-2 space-y-1 text-xs text-slate-500">
                {p.options.filter(o => o.count > 0).map(o => (
                  <li key={o.id}><span className="font-semibold text-slate-700">{o.label} :</span> {o.voters.join(", ")}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </div>
  );
}
