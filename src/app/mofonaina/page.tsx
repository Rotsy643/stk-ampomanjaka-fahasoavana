"use client";

import { useCallback, useEffect, useState } from "react";
import { Sunrise, RefreshCw, BookOpen, Loader2, AlertCircle, Pencil, Check } from "lucide-react";

type Verse = {
  day: string; text_mg: string; text_fr: string; reference: string; source: string;
};

export default function MofonainaPage() {
  const [verse, setVerse] = useState<Verse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [needsSetup, setNeedsSetup] = useState("");
  const [editing, setEditing] = useState(false);
  const [mg, setMg] = useState("");
  const [fr, setFr] = useState("");
  const [refB, setRefB] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/mofonaina${force ? "?force=1" : ""}`);
      const data = await res.json();
      setVerse(data.verse);
      setNeedsSetup(data.needs_setup || "");
      setError(data.error || "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function startEdit() {
    if (!verse) return;
    setMg(verse.text_mg); setFr(verse.text_fr); setRefB(verse.reference);
    setEditing(true);
  }

  async function saveManual() {
    setSaving(true);
    try {
      const res = await fetch("/api/mofonaina", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text_mg: mg, text_fr: fr, reference: refB }),
      });
      if (res.ok) {
        const { verse } = await res.json();
        setVerse(verse);
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  }

  const dateLabel = new Date().toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-800">
            <Sunrise className="text-amber-500" /> Mofon&apos;aina
          </h1>
          <p className="text-sm capitalize text-slate-400">{dateLabel}</p>
        </div>
        <button onClick={() => load(true)} className="btn-ghost !py-2" disabled={loading}>
          {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          <span className="hidden sm:inline">Régénérer</span>
        </button>
      </div>

      {loading && !verse && (
        <div className="card p-12 text-center text-slate-400">
          <Loader2 size={32} className="mx-auto mb-3 animate-spin text-brand-500" />
          Récupération du verset du jour…
        </div>
      )}

      {!loading && !verse && needsSetup === "api_key" && (
        <div className="card p-6">
          <div className="flex items-start gap-3 text-amber-600">
            <AlertCircle className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">IA non configurée</p>
              <p className="mt-1 text-sm text-slate-600">
                Pour que le verset du jour soit généré automatiquement depuis le Mofon&apos;aina 2027 :
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                <li>Obtenez une clé API Grok sur <span className="font-semibold">console.x.ai</span></li>
                <li>Mettez <code className="rounded bg-slate-100 px-1">XAI_API_KEY=votre-clé</code> dans le fichier <code className="rounded bg-slate-100 px-1">.env</code></li>
                <li>Placez la photo du Mofon&apos;aina 2027 dans <code className="rounded bg-slate-100 px-1">data/mofonaina/mofonaina.jpg</code></li>
                <li>Redémarrez le serveur</li>
              </ol>
              <button onClick={startEdit} className="btn-ghost mt-4 !py-2">
                <Pencil size={15} /> Saisir le verset manuellement pour aujourd&apos;hui
              </button>
            </div>
          </div>
        </div>
      )}

      {!loading && !verse && needsSetup === "image" && (
        <div className="card p-6">
          <div className="flex items-start gap-3 text-amber-600">
            <AlertCircle className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Photo du Mofon&apos;aina manquante</p>
              <p className="mt-1 text-sm text-slate-600">
                Placez la photo du Mofon&apos;aina 2027 dans{" "}
                <code className="rounded bg-slate-100 px-1">data/mofonaina/mofonaina.jpg</code>{" "}
                (ou changez <code className="rounded bg-slate-100 px-1">MOFONAINA_IMAGE</code> dans le fichier <code className="rounded bg-slate-100 px-1">.env</code>),
                puis réessayez.
              </p>
              <button onClick={startEdit} className="btn-ghost mt-4 !py-2">
                <Pencil size={15} /> Saisir le verset manuellement
              </button>
            </div>
          </div>
        </div>
      )}

      {!loading && !verse && !needsSetup && error && (
        <div className="card p-6 text-center">
          <AlertCircle className="mx-auto mb-2 text-red-400" />
          <p className="text-sm text-slate-600">{error}</p>
          <button onClick={() => load(true)} className="btn-ghost mt-4 !py-2">Réessayer</button>
        </div>
      )}

      {verse && (
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 p-6 text-white">
            <Sunrise size={28} className="mb-3 opacity-90" />
            <p className="text-xs font-bold uppercase tracking-widest text-white/80">Verset du jour</p>
            {verse.reference && (
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-sm font-bold backdrop-blur">
                <BookOpen size={13} /> {verse.reference}
              </p>
            )}
          </div>
          {editing ? (
            <div className="space-y-3 p-5">
              <input className="input" placeholder="Référence (ex: Salamo 46:1)" value={refB} onChange={e => setRefB(e.target.value)} />
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-400">Malagasy</label>
                <textarea className="input resize-none" rows={3} value={mg} onChange={e => setMg(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-400">Français</label>
                <textarea className="input resize-none" rows={3} value={fr} onChange={e => setFr(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <button onClick={saveManual} className="btn-primary flex-1" disabled={saving}>
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Enregistrer
                </button>
                <button onClick={() => setEditing(false)} className="btn-ghost">Annuler</button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              <div className="p-5">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-widest text-brand-500">Malagasy</p>
                <p className="text-lg leading-relaxed text-slate-800">{verse.text_mg || "—"}</p>
              </div>
              <div className="p-5">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-widest text-amber-500">Français</p>
                <p className="leading-relaxed text-slate-700">{verse.text_fr || "—"}</p>
              </div>
              <div className="flex items-center justify-between p-4">
                <p className="text-xs text-slate-400">
                  {verse.source === "ai" ? "Généré par l'IA depuis le Mofon'aina 2027" : "Saisi manuellement"} • {verse.day}
                </p>
                <button onClick={startEdit} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">
                  <Pencil size={13} /> Corriger
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
