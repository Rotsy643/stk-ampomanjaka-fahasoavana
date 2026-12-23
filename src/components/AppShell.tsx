"use client";
import Avatar from "@/components/Avatar";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home, Music, ListMusic, MessageCircle, Music4, Sunrise, LogOut, Menu, X, SunMoon, Users, FolderOpen, CalendarCheck, CalendarDays
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatLong, formatDeadline } from "@/lib/saturday";
import { forgetThisDevice } from "@/lib/push-client";

const NAV = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/chants", label: "Chants", icon: Music },
  { href: "/gestion", label: "Gestion", icon: ListMusic },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/instruments", label: "Instruments", icon: Music4 },
  { href: "/mofonaina", label: "Mofon'aina", icon: Sunrise },
  { href: "/membres", label: "Membres", icon: Users },
  { href: "/mediatheque", label: "Médiathèque", icon: FolderOpen },
  { href: "/presence", label: "Présence", icon: CalendarCheck },
];

type User = { id: number; name: string; email: string; role: string; voice: string; avatar: string };

function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
}

export default function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    try { sessionStorage.removeItem("stk-presence-later"); } catch {}
    await forgetThisDevice();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const load = () => fetch(document.hidden ? "/api/conversations" : "/api/conversations?actif=1")
      .then(r => (r.ok ? r.json() : null))
      .then(d => d && setUnread(d.conversations.reduce((n: number, c: { unread: number }) => n + c.unread, 0)))
      .catch(() => {});
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  // Rappel de présence : la réponse pour la prochaine répétition du samedi est-elle donnée ?
  const [presence, setPresence] = useState<{ date: string; answered: boolean; overdue: boolean } | null>(null);
  const [reminder, setReminder] = useState(false);
  useEffect(() => {
    const check = () => fetch("/api/presence/status")
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!d) return;
        setPresence(d);
        let later = false;
        try { later = sessionStorage.getItem("stk-presence-later") === "1"; } catch {}
        setReminder(!d.answered && !later);
      })
      .catch(() => {});
    check();
    window.addEventListener("presence-updated", check);
    return () => window.removeEventListener("presence-updated", check);
  }, []);
  const needsPresence = !!presence && !presence.answered;
  function laterReminder() {
    try { sessionStorage.setItem("stk-presence-later", "1"); } catch {}
    setReminder(false);
  }
  const badge = (href: string) => href === "/presence" ? needsPresence && (
    <span aria-label="Réponse de présence attendue" className="ml-auto h-2.5 w-2.5 rounded-full bg-red-500" />
  ) : href === "/chat" && unread > 0 && (
    <span aria-label={`${unread} messages non lus`} className="ml-auto rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>
  );

  return (
    <div className="flex min-h-screen">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-slate-200 bg-white px-4 py-5 lg:flex">
        <Link href="/" aria-label="STK Ampomanjaka Fahasoavana, accueil" className="mb-5 block shrink-0 px-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="STK Ampomanjaka Fahasoavana" className="keep-light mx-auto h-auto w-44 rounded-xl bg-white p-2" />
        </Link>
        <nav className="flex-1 space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
              className={`nav-item ${isActive(href) ? "nav-item-active" : ""}`}>
              <Icon size={18} /> {label}{badge(href)}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-100 pt-3">
          <Link href="/profil" className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-100">
            <Avatar name={user.name} src={user.avatar} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-800">{user.name}</p>
              <p className="truncate text-xs text-slate-400">{user.voice || user.email}</p>
            </div>
          </Link>
          <button onClick={toggleTheme} className="nav-item w-full">
            <SunMoon size={18} /> Clair / sombre
          </button>
          <button onClick={logout} className="nav-item w-full text-red-500 hover:bg-red-50 hover:text-red-600">
            <LogOut size={18} /> Se déconnecter
          </button>
        </div>
      </aside>

      {/* Topbar mobile */}
      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-emblem.png" alt="STK" className="keep-light h-8 w-auto rounded-md bg-white" />
          <span className="text-sm font-bold text-slate-800">Ampomanjaka Fahasoavana</span>
        </div>
        <button onClick={toggleTheme} aria-label="Changer de thème" className="rounded-lg p-2 hover:bg-slate-100">
          <SunMoon size={20} />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] space-y-1 rounded-2xl bg-white p-3 shadow-lg">
            {NAV.filter(n => ["/agenda", "/gestion", "/instruments", "/membres", "/mediatheque", "/presence"].includes(n.href)).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)}
                className={`nav-item ${isActive(href) ? "nav-item-active" : ""}`}>
                <Icon size={18} /> {label}{badge(href)}
              </Link>
            ))}
            <Link href="/profil" onClick={() => setOpen(false)} className="nav-item">
              <Avatar name={user.name} src={user.avatar} size={22} /> Mon profil
            </Link>
            <button onClick={logout} className="nav-item w-full text-red-500">
              <LogOut size={18} /> Se déconnecter
            </button>
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.filter(n => !["/agenda", "/gestion", "/instruments", "/membres", "/mediatheque", "/presence"].includes(n.href)).map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} onClick={() => setOpen(false)}
            className={`flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium ${isActive(href) ? "text-brand-600" : "text-slate-500"}`}>
            <span className="relative"><Icon size={20} /><span className="absolute -top-1 left-3">{badge(href)}</span></span> {label}
          </Link>
        ))}
        <button onClick={() => setOpen(!open)} aria-expanded={open}
          className="flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium text-slate-500">
          <span className="relative">
            {open ? <X size={20} /> : <Menu size={20} />}
            {needsPresence && <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-red-500" />}
          </span> Plus
        </button>
      </nav>

      <main className="min-w-0 flex-1 px-4 pb-24 pt-20 lg:ml-64 lg:px-8 lg:pb-10 lg:pt-8">
        <div className="mx-auto max-w-3xl">{children}</div>
      </main>

      {reminder && presence && !pathname.startsWith("/presence") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={laterReminder}>
          <div className="card w-full max-w-sm space-y-3 p-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 text-brand-600">
              <CalendarCheck size={22} /> <p className="font-bold text-slate-800">Répétition de samedi</p>
            </div>
            <p className="text-sm text-slate-600">
              Confirmez votre présence pour la répétition du <span className="font-semibold">{formatLong(presence.date)}</span>.
            </p>
            <p className={`text-sm font-medium ${presence.overdue ? "text-red-500" : "text-amber-600"}`}>
              {presence.overdue ? "Le délai est dépassé : répondez dès que possible." : `Réponse attendue avant ${formatDeadline(presence.date)}.`}
            </p>
            <div className="flex gap-2">
              <button onClick={() => { setReminder(false); router.push("/presence"); }} className="btn-primary flex-1 !py-2">Répondre maintenant</button>
              <button onClick={laterReminder} className="btn-ghost !py-2">Plus tard</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
