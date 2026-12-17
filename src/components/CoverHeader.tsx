"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Camera, Loader2, Music, Trash2 } from "lucide-react";
import { sendFile } from "@/lib/upload-client";

// Réduit la photo avant l'envoi : chargement rapide sur téléphone et économie de stockage
async function shrink(file: File, maxWidth = 1600): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bmp.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "couverture.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export default function CoverHeader() {
  const pathname = usePathname();
  const [cover, setCover] = useState<string | null>(null); // null = chargement
  const [members, setMembers] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pathname !== "/") return;
    Promise.all([fetch("/api/cover"), fetch("/api/auth/me")])
      .then(async ([c, m]) => {
        const cover = c.ok ? await c.json() : { url: "", members: null };
        const me = m.ok ? await m.json() : null;
        setCover(cover.url || "");
        setMembers(cover.members ?? null);
        setIsAdmin(me?.user?.role === "admin");
      })
      .catch(() => setCover(""));
  }, [pathname]);

  if (pathname !== "/") return null;

  async function save(url: string) {
    const res = await fetch("/api/cover", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
    if (!res.ok) throw new Error();
    setCover(url);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const sent = await sendFile(await shrink(file));
      if (!sent) throw new Error();
      await save(sent.url);
    } catch {
      setError("La photo n'a pas pu être envoyée. Essayez une autre image.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Retirer la photo de couverture ?")) return;
    setBusy(true);
    try { await save(""); } catch { setError("Suppression impossible."); } finally { setBusy(false); }
  }

  const btn = "inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/70 disabled:opacity-60";

  return (
    <header className="card mb-5 overflow-hidden !p-0">
      <div className="relative aspect-[2/1] w-full bg-gradient-to-br from-brand-800 via-brand-600 to-brand-400 sm:aspect-[5/2] md:aspect-[3/1]">
        {cover === null && <div className="skeleton absolute inset-0 !rounded-none" />}
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="Photo de couverture de la chorale" className="absolute inset-0 h-full w-full object-cover" />
        ) : cover === "" ? (
          <Music aria-hidden size={140} strokeWidth={1.2} className="absolute -right-4 -bottom-6 text-white/15 sm:size-[200px]" />
        ) : null}
        {cover && <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />}

        {isAdmin && cover !== null && (
          <div className="absolute right-3 top-3 flex gap-2">
            <button onClick={() => fileRef.current?.click()} disabled={busy} className={btn} aria-label="Changer la photo de couverture">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
              <span className="hidden sm:inline">{cover ? "Changer la couverture" : "Ajouter une couverture"}</span>
            </button>
            {cover && (
              <button onClick={remove} disabled={busy} className={btn} aria-label="Retirer la photo de couverture"><Trash2 size={14} /></button>
            )}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPick} />
          </div>
        )}
      </div>

      <div className="flex items-end gap-3 px-4 pb-4 sm:gap-4 sm:px-6 sm:pb-5">
        <div className="keep-light relative z-10 -mt-8 shrink-0 rounded-2xl bg-white p-2 shadow-md ring-4 ring-white dark:ring-[#363d49] sm:-mt-10 sm:p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-emblem.png" alt="Logo STK" className="h-12 w-auto sm:h-16" />
        </div>
        <div className="min-w-0 pt-2 leading-tight">
          <h1 className="truncate text-lg font-bold text-slate-800 sm:text-2xl">STK Ampomanjaka</h1>
          <p className="truncate text-sm font-semibold text-brand-600">
            Fahasoavana{members ? <span className="font-normal text-slate-400"> · {members} membre{members > 1 ? "s" : ""}</span> : null}
          </p>
        </div>
      </div>
      {error && <p className="px-4 pb-3 text-sm text-red-500 sm:px-6">{error}</p>}
    </header>
  );
}
