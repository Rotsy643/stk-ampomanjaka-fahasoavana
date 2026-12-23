"use client";
import { sendFile } from "@/lib/upload-client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import NotificationSettings from "@/components/NotificationSettings";

export default function ProfilPage() {
  const router = useRouter();
  const [form, setForm] = useState<{ name: string; voice: string; avatar: string } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(({ user }) =>
      user && setForm({ name: user.name, voice: user.voice || "", avatar: user.avatar || "" }));
  }, []);

  if (!form) return <div className="card p-4"><div className="skeleton h-40 w-full" /></div>;

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setMessage("Photo trop lourde (5 Mo maximum)");
    setBusy(true);
    const sent = await sendFile(file);
    setBusy(false);
    if (!sent) return setMessage("Envoi impossible (JPG, PNG ou WebP, 5 Mo maximum)");
    setForm(f => f && { ...f, avatar: sent.url });
    setMessage("Appuie sur Enregistrer pour garder la photo");
  }

  async function save() {
    setBusy(true);
    const res = await fetch("/api/profile", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
    });
    const data = await res.json();
    setBusy(false);
    setMessage(res.ok ? "Profil enregistré" : data.error || "Erreur");
    if (res.ok) router.refresh();
  }

  return (
    <>
    <div className="card mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-xl font-bold text-slate-800">Mon profil</h1>
      <div className="flex flex-col items-center gap-3">
        <Avatar name={form.name} src={form.avatar} size={112} />
        <label className="btn-ghost cursor-pointer">
          Changer la photo
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
            onChange={e => upload(e.target.files?.[0])} />
        </label>
      </div>
      <label className="block text-sm font-medium">Nom
        <input className="input mt-1" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="block text-sm font-medium">Voix
        <select className="input mt-1" value={form.voice} onChange={e => setForm({ ...form, voice: e.target.value })}>
          <option value="">— Choisir —</option>
          {["Soprano", "Alto", "Ténor", "Basse"].map(v => <option key={v}>{v}</option>)}
        </select>
      </label>
      <button className="btn-primary w-full" onClick={save} disabled={busy}>Enregistrer</button>
      <p role="status" className="text-center text-sm text-slate-500">{message}</p>
    </div>
    <NotificationSettings />
    </>
  );
}
