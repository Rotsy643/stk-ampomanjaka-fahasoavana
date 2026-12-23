"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, X } from "lucide-react";
import { isIos, isStandalone, pushSupported, subscribeDevice } from "@/lib/push-client";

const KEY = "stk-notif-later";
const WAIT_MS = 3 * 24 * 3600 * 1000; // on repropose au bout de 3 jours

type Mode = "ask" | "install" | null;

// Remet l'abonnement à jour en silence (autorisation déjà accordée) et propose d'activer les notifications sur l'Accueil
export default function NotificationPrompt() {
  const pathname = usePathname();
  const [mode, setMode] = useState<Mode>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pathname.startsWith("/login")) return;
    let cancelled = false;
    (async () => {
      const me = await fetch("/api/auth/me").then(r => (r.ok ? r.json() : null)).catch(() => null);
      if (!me?.user || cancelled) return;
      if (pushSupported() && Notification.permission === "granted") {
        subscribeDevice(false); // rattache cet appareil au membre connecté
        return;
      }
      if (pathname !== "/") return;
      let later = 0;
      try { later = Number(localStorage.getItem(KEY) || 0); } catch {}
      if (Date.now() - later < WAIT_MS) return;
      const info = await fetch("/api/push").then(r => (r.ok ? r.json() : null)).catch(() => null);
      if (!info?.enabled || cancelled) return;
      if (pushSupported() && Notification.permission === "default") setMode("ask");
      else if (!pushSupported() && isIos() && !isStandalone()) setMode("install");
    })();
    return () => { cancelled = true; };
  }, [pathname]);

  function later() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch {}
    setMode(null);
  }

  async function enable() {
    setBusy(true);
    const r = await subscribeDevice(true);
    setBusy(false);
    if (r === "ok" || r === "denied") setMode(null);
    if (r === "denied") later();
  }

  if (!mode || pathname !== "/") return null;

  return (
    <div className="card mb-4 flex items-start gap-3 p-4">
      <Bell size={22} className="mt-0.5 shrink-0 text-brand-600" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800">Recevez les notifications sur votre téléphone</p>
        <p className="mt-0.5 text-sm text-slate-500">
          {mode === "ask"
            ? "Messages, réactions, commentaires, sondages, rappel de présence : soyez prévenu même quand l'application est fermée."
            : "Pour les recevoir sur iPhone, installez d'abord l'application : bouton Partager de Safari, puis « Sur l'écran d'accueil »."}
        </p>
        <div className="mt-3 flex gap-2">
          {mode === "ask" && <button onClick={enable} disabled={busy} className="btn-primary !px-4 !py-1.5 text-sm">Activer</button>}
          <button onClick={later} className="btn-ghost !px-4 !py-1.5 text-sm">Plus tard</button>
        </div>
      </div>
      <button onClick={later} aria-label="Fermer" className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X size={16} /></button>
    </div>
  );
}
