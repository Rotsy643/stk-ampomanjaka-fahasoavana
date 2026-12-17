"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [voice, setVoice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const url = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body = mode === "login" ? { email, password } : { name, email, password, voice, code };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Une erreur est survenue");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-700 via-brand-700 to-brand-500 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center text-white">
          <div className="keep-light mx-auto mb-4 w-56 rounded-3xl bg-white p-4 shadow-xl shadow-black/10 sm:w-64">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-auto w-full" />
          </div>
          <h1 className="sr-only">STK Ampomanjaka Fahasoavana</h1>
          <p className="mt-1 text-sm text-white/80">Espace membre de la chorale</p>
        </div>

        <div className="card p-6 sm:p-8">
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "login" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "register" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"
              }`}
            >
              Créer un compte
            </button>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Nom complet</label>
                  <input className="input" value={name} onChange={e => setName(e.target.value)}
                    placeholder="Ex: Rakoto Jean" required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Pupitre / Voix</label>
                  <select required className="input" value={voice} onChange={e => setVoice(e.target.value)}>
                    <option value="">— Choisir —</option>
                    <option>Soprano</option>
                    <option>Alto</option>
                    <option>Ténor</option>
                    <option>Basse</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Code d&apos;invitation</label>
                  <input className="input" value={code} onChange={e => setCode(e.target.value)}
                    placeholder="Demandez-le au responsable de la chorale" />
                </div>
              </>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
              <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="exemple@email.com" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Mot de passe</label>
              <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••" required minLength={6} />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600">{error}</p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading && <Loader2 size={16} className="animate-spin" />}
              {mode === "login" ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-white/70">
          Le premier compte créé devient administrateur de la chorale.
        </p>
      </div>
    </div>
  );
}
