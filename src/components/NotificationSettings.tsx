"use client";
import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { currentEndpoint, isIos, isStandalone, pushSupported, subscribeDevice, unsubscribeDevice } from "@/lib/push-client";

const LABELS: Record<string, string> = {
  messages: "Messages du chat",
  likes: "J'aime sur mes publications",
  comments: "Commentaires et réponses",
  polls: "Nouveaux sondages",
  programmes: "Programmes de chants",
  presence: "Rappel de présence (jeudi et vendredi)",
  posts: "Nouvelles publications des autres membres",
};

export default function NotificationSettings() {
  const [info, setInfo] = useState<{ enabled: boolean; prefs: Record<string, boolean> } | null>(null);
  const [supported, setSupported] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [active, setActive] = useState(false); // cet appareil est-il abonné ?
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [needsInstall, setNeedsInstall] = useState(false);

  const refresh = useCallback(async () => {
    const ok = pushSupported();
    setSupported(ok);
    setNeedsInstall(!ok && isIos() && !isStandalone());
    try {
      const res = await fetch("/api/push");
      if (res.ok) setInfo(await res.json());
    } catch {}
    if (ok) {
      setPermission(Notification.permission);
      setActive(Notification.permission === "granted" && !!(await currentEndpoint()));
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  async function enable() {
    setBusy(true);
    setMessage("");
    const r = await subscribeDevice(true);
    setBusy(false);
    if (r === "denied") setMessage("Les notifications sont bloquées. Autorisez-les dans les réglages du navigateur, puis réessayez.");
    else if (r === "server") setMessage("Les notifications ne sont pas encore activées sur ce site.");
    else if (r !== "ok") setMessage("Activation impossible pour le moment. Réessayez.");
    else setMessage("Notifications activées sur cet appareil.");
    await refresh();
  }

  async function disable() {
    setBusy(true);
    setMessage("");
    try { await unsubscribeDevice(); setMessage("Notifications désactivées sur cet appareil."); } catch { setMessage("Désactivation impossible."); }
    setBusy(false);
    await refresh();
  }

  async function test() {
    setBusy(true);
    const res = await fetch("/api/push/test", { method: "POST" });
    const d = await res.json().catch(() => null);
    setBusy(false);
    setMessage(res.ok ? "Notification envoyée : elle doit apparaître dans quelques secondes." : d?.error || "Envoi impossible");
  }

  async function toggle(key: string, value: boolean) {
    if (!info) return;
    setInfo({ ...info, prefs: { ...info.prefs, [key]: value } });
    await fetch("/api/push", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefs: { [key]: value } }) });
  }

  if (!info) return null;

  return (
    <div className="card mx-auto mt-4 max-w-md space-y-3 p-6">
      <div className="flex items-center gap-2">
        {active ? <Bell size={20} className="text-brand-600" /> : <BellOff size={20} className="text-slate-400" />}
        <h2 className="text-lg font-bold text-slate-800">Notifications</h2>
      </div>

      {!info.enabled && <p className="text-sm text-slate-500">Les notifications ne sont pas encore activées sur ce site.</p>}

      {info.enabled && needsInstall && (
        <p className="text-sm text-slate-500">
          Sur iPhone, installez d&apos;abord l&apos;application : touchez le bouton Partager de Safari, puis « Sur l&apos;écran d&apos;accueil ».
          Ouvrez-la ensuite depuis son icône et revenez sur cette page.
        </p>
      )}
      {info.enabled && !supported && !needsInstall && (
        <p className="text-sm text-slate-500">Ce navigateur ne permet pas les notifications. Essayez Chrome, ou l&apos;application installée.</p>
      )}

      {info.enabled && supported && permission === "denied" && (
        <p className="text-sm text-amber-600">Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur (le cadenas à côté de l&apos;adresse), puis rechargez la page.</p>
      )}

      {info.enabled && supported && permission !== "denied" && !active && (
        <>
          <p className="text-sm text-slate-500">Recevez une alerte sur ce téléphone pour les messages, les j&apos;aime, les commentaires et plus encore.</p>
          <button onClick={enable} disabled={busy} className="btn-primary w-full">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Bell size={16} />} Activer les notifications
          </button>
        </>
      )}

      {info.enabled && supported && active && (
        <>
          <p className="text-sm font-medium text-emerald-600">Activées sur cet appareil</p>
          <div className="divide-y divide-slate-100">
            {Object.keys(LABELS).map(k => (
              <label key={k} className="flex cursor-pointer items-center justify-between gap-3 py-2.5 text-sm text-slate-700">
                <span>{LABELS[k]}</span>
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand-600" checked={!!info.prefs[k]} onChange={e => toggle(k, e.target.checked)} />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={test} disabled={busy} className="btn-ghost !py-2 text-sm">Envoyer une notification test</button>
            <button onClick={disable} disabled={busy} className="btn-ghost !py-2 text-sm text-red-500">Désactiver sur cet appareil</button>
          </div>
        </>
      )}
      {message && <p role="status" className="text-sm text-slate-500">{message}</p>}
    </div>
  );
}
