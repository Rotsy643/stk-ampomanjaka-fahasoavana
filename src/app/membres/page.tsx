"use client";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import Link from "next/link";
import { Users } from "lucide-react";

type Member = { id: number; name: string; role: string; voice: string; avatar: string };

const VOICES = ["Soprano", "Alto", "Ténor", "Basse"];

export default function MembresPage() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    fetch("/api/users")
      .then(r => r.json())
      .then(d => setMembers(d.users || []))
      .catch(() => setMembers([]));
  }, []);

  if (!members) return <div className="card p-4"><div className="skeleton h-40 w-full" /></div>;

  const shown = filter ? members.filter(m => m.voice === filter) : members;
  const count = (v: string) => members.filter(m => m.voice === v).length;
  const chip = (active: boolean) => `btn-ghost !py-1.5 !px-3 text-sm ${active ? "!border-brand-400 !bg-brand-50 !text-brand-700" : "text-slate-600"}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Users size={22} className="text-brand-600" />
        <h1 className="text-xl font-bold text-slate-800">Membres ({members.length})</h1>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setFilter("")} className={chip(filter === "")}>Tous ({members.length})</button>
        {VOICES.map(v => (
          <button key={v} onClick={() => setFilter(v)} className={chip(filter === v)}>{v} ({count(v)})</button>
        ))}
      </div>

      <div className="card divide-y divide-slate-100 p-2">
        {shown.length === 0 && <p className="p-4 text-center text-sm text-slate-400">Aucun membre dans cette voix.</p>}
        {shown.map(m => (
          <Link key={m.id} href={`/membres/${m.id}`} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-slate-50">
            <Avatar name={m.name} src={m.avatar} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-800">{m.name}</p>
            </div>
            {m.role === "admin" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">ADMIN</span>}
            {m.voice && <span className="badge">{m.voice}</span>}
          </Link>
        ))}
      </div>
    </div>
  );
}
