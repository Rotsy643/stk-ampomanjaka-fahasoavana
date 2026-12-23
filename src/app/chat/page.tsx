"use client";
import Avatar from "@/components/Avatar";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, Send, Users, User, X, Check, CheckCheck, Paperclip, Mic, Trash2, FileText, Pencil, SmilePlus } from "lucide-react";
import Lightbox from "@/components/Lightbox";
import Link from "next/link";
import { lastSeen } from "@/lib/presence";
import { sendFile } from "@/lib/upload-client";
import { REACTIONS } from "@/lib/reactions";

type Member = { id: number; name: string; avatar?: string; last_seen?: string | null; online?: number };
type Conversation = {
  id: number; is_group: number; name: string;
  last_message: string | null; last_at: string | null; unread: number; members: Member[];
};
type Message = {
  id: number; content: string; user_id: number; author_name: string; author_avatar: string; created_at: string;
  attachment_url: string; attachment_name: string; attachment_kind: string; edited_at: string;
};
type Reaction = { message_id: number; user_id: number; emoji: string; name: string };
type Read = { user_id: number; last_read_id: number };
type Attachment = { url: string; name: string; kind: string };

const ACCEPT = "image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt";
const IMAGE_EXT = /\.(jpe?g|png|gif|webp)$/i;
const VIDEO_EXT = /\.(mp4|webm|mov)$/i;

export default function ChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [meId, setMeId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [users, setUsers] = useState<Member[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [groupName, setGroupName] = useState("");
  const [isGroup, setIsGroup] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [reads, setReads] = useState<Read[]>([]);
  const [showMembers, setShowMembers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const keepRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeId = active?.id;
  const openedRef = useRef(false);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Arrivée depuis un profil : /chat?c=12 ouvre directement la discussion
  useEffect(() => {
    if (openedRef.current || !conversations.length) return;
    openedRef.current = true;
    const wanted = Number(new URLSearchParams(window.location.search).get("c"));
    const found = conversations.find(c => c.id === wanted);
    if (found) setActive(found);
  }, [conversations]);

  const loadConversations = useCallback(async () => {
    const [convRes, meRes] = await Promise.all([fetch(document.hidden ? "/api/conversations" : "/api/conversations?actif=1"), fetch("/api/auth/me")]);
    const { conversations } = await convRes.json();
    const { user } = await meRes.json();
    setConversations(conversations || []);
    setMeId(user?.id ?? null);
  }, []);

  useEffect(() => {
    loadConversations();
    const t = setInterval(loadConversations, 5000);
    return () => clearInterval(t);
  }, [loadConversations]);

  const loadMessages = useCallback(async () => {
    if (!active || document.hidden) return;
    const res = await fetch(`/api/conversations/${active.id}/messages`);
    if (!res.ok) return;
    const { messages, reads, reactions } = await res.json();
    setMessages(messages || []);
    setReads(reads || []);
    setReactions(reactions || []);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    loadMessages();
    const t = setInterval(loadMessages, 3000);
    return () => clearInterval(t);
  }, [active, loadMessages]);

  // On ne descend que lorsqu'un nouveau message arrive
  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lastId]);

  // Changement de conversation : on repart de zéro
  useEffect(() => {
    setMessages([]); setReads([]); setError(""); setShowMembers(false);
    setReactions([]); setMenuFor(null); setEditing(null); setDraft("");
    return () => { keepRef.current = false; recorderRef.current?.state === "recording" && recorderRef.current.stop(); };
  }, [activeId]);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  // Arrêt automatique après 5 minutes
  useEffect(() => {
    if (recording && seconds >= 300) stopRecording(true);
  }, [recording, seconds]);

  async function openNew() {
    setShowNew(true);
    setSelected([]); setGroupName(""); setIsGroup(false);
    const res = await fetch("/api/users");
    const { users } = await res.json();
    setUsers((users || []).filter((u: Member) => u.id !== meId));
  }

  async function createConversation() {
    if (isGroup) {
      if (!groupName.trim()) return;
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: groupName, is_group: true }),
      });
      if (res.ok) {
        setShowNew(false);
        await loadConversations();
      }
      return;
    }
    if (selected.length === 0) return;
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member_ids: selected, is_group: false }),
    });
    if (res.ok) {
      setShowNew(false);
      await loadConversations();
    }
  }

  async function post(convId: number, body: { content?: string; attachment?: Attachment }) {
    const res = await fetch(`/api/conversations/${convId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) setError("Message non envoyé. Vérifiez la connexion.");
    await loadMessages();
    await loadConversations();
    return !!res?.ok;
  }

  function startEdit(m: Message) {
    setMenuFor(null); setError("");
    setEditing(m); setDraft(m.content);
    inputRef.current?.focus();
  }

  function cancelEdit() {
    setEditing(null); setDraft("");
  }

  async function saveEdit() {
    const text = draft.trim();
    if (!text || !active || !editing) return;
    setError("");
    const res = await fetch(`/api/conversations/${active.id}/messages/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text }),
    }).catch(() => null);
    if (!res?.ok) { setError("Modification non enregistrée. Vérifiez la connexion."); return; }
    cancelEdit();
    await loadMessages();
    await loadConversations();
  }

  async function react(messageId: number, emoji: string) {
    if (!active) return;
    setMenuFor(null); setError("");
    const res = await fetch(`/api/conversations/${active.id}/messages/${messageId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji }),
    }).catch(() => null);
    if (!res?.ok) setError("Réaction non envoyée. Vérifiez la connexion.");
    await loadMessages();
  }

  async function sendMessage() {
    if (editing) return saveEdit();
    const text = draft.trim();
    if (!text || !active) return;
    setDraft(""); setError("");
    if (!(await post(active.id, { content: text }))) setDraft(text);
  }

  async function sendAttachment(file: File, kind: string, convId: number) {
    setError("");
    if (file.size > 50 * 1024 * 1024) { setError("Fichier trop volumineux (50 Mo maximum)."); return; }
    setBusy(true);
    const sent = await sendFile(file);
    if (sent) await post(convId, { attachment: { url: sent.url, name: file.name, kind } });
    else setError("Envoi impossible : type de fichier non autorisé ou connexion coupée.");
    setBusy(false);
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !active) return;
    const kind = IMAGE_EXT.test(file.name) ? "image" : VIDEO_EXT.test(file.name) ? "video" : "file";
    sendAttachment(file, kind, active.id);
  }

  async function startRecording() {
    if (!active) return;
    setError("");
    const convId = active.id;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // MP4 (AAC) en priorité : lisible aussi sur iPhone
      const mime = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/ogg"]
        .find(t => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        setRecording(false);
        if (!keepRef.current) return;
        const type = (recorder.mimeType || "audio/webm").split(";")[0];
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        sendAttachment(new File(chunks, `vocal.${ext}`, { type }), "voice", convId);
      };
      recorderRef.current = recorder;
      keepRef.current = false;
      recorder.start();
      setSeconds(0);
      setRecording(true);
    } catch {
      setError("Micro indisponible. Autorisez le micro dans le navigateur.");
    }
  }

  function stopRecording(send: boolean) {
    keepRef.current = send;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  function convTitle(c: Conversation) {
    if (c.is_group) return c.name || "Groupe";
    const other = c.members.find(m => m.id !== meId);
    return other?.name || "Conversation";
  }

  // Version à jour de la conversation ouverte (présence, membres)
  const current = conversations.find(c => c.id === activeId) ?? active;
  const otherOf = (c: Conversation) => c.members.find(m => m.id !== meId);
  const onlineCount = current?.members.filter(m => m.online).length ?? 0;
  const lastMine = [...messages].reverse().find(m => m.user_id === meId)?.id;
  const readers = (id: number) => reads.filter(r => r.last_read_id >= id).length;
  const photos = messages.filter(m => m.attachment_kind === "image").map(m => m.attachment_url);

  return (
    <div className="flex h-[calc(100dvh-10rem-env(safe-area-inset-bottom))] overflow-hidden rounded-2xl border border-slate-200 bg-white lg:h-[calc(100vh-6rem)]">
      {/* Liste conversations */}
      <div className={`flex w-full flex-col border-r border-slate-100 sm:w-80 sm:shrink-0 ${active ? "hidden sm:flex" : "flex"}`}>
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <h1 className="font-bold text-slate-800">Messages</h1>
          <button onClick={openNew} className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
            <Plus size={14} /> Nouveau
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 && (
            <p className="p-6 text-center text-sm text-slate-400">Aucune conversation. Cliquez sur « Nouveau » pour commencer.</p>
          )}
          {conversations.map(c => (
            <button key={c.id} onClick={() => setActive(c)}
              className={`flex w-full items-center gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50 ${active?.id === c.id ? "bg-brand-50" : ""}`}>
              <div className="relative shrink-0">
                <div className={`flex h-10 w-10 items-center justify-center rounded-full text-white ${c.is_group ? "bg-gradient-to-br from-emerald-500 to-emerald-400" : "bg-gradient-to-br from-brand-500 to-brand-400"}`}>
                  {c.is_group ? <Users size={17} /> : <User size={17} />}
                </div>
                {!c.is_group && !!otherOf(c)?.online && (
                  <span aria-label="En ligne" className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{convTitle(c)}</p>
                <p className={`truncate text-xs ${c.unread && active?.id !== c.id ? "font-bold text-brand-600" : "text-slate-400"}`}>{c.last_message || "Nouvelle conversation"}</p>
              </div>
              {c.unread > 0 && active?.id !== c.id && (
                <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{c.unread}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Fil de discussion */}
      <div className={`flex min-w-0 flex-1 flex-col ${active ? "flex" : "hidden sm:flex"}`}>
        {!active ? (
          <div className="flex flex-1 items-center justify-center p-6 text-center text-slate-400">
            Sélectionnez une conversation pour discuter.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-slate-100 p-3">
              <button onClick={() => setActive(null)} className="rounded-lg p-2 hover:bg-slate-100 sm:hidden">
                <ArrowLeft size={18} />
              </button>
              <div className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${active.is_group ? "bg-emerald-500" : "bg-brand-500"}`}>
                {active.is_group ? <Users size={15} /> : <User size={15} />}
              </div>
              <button onClick={() => setShowMembers(v => !v)} disabled={!current?.is_group} className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-bold text-slate-800">{current && convTitle(current)}</p>
                <p className="truncate text-xs text-slate-400">
                  {current?.is_group
                    ? `${current.members.length} membres · ${onlineCount} en ligne`
                    : current && (otherOf(current)?.online ? "En ligne" : lastSeen(otherOf(current)?.last_seen))}
                </p>
              </button>
              {current && !current.is_group && otherOf(current) && (
                <Link href={`/membres/${otherOf(current)!.id}`} className="shrink-0 text-xs font-semibold text-brand-600">Profil</Link>
              )}
            </div>
            {showMembers && !!current?.is_group && (
              <ul className="max-h-48 overflow-y-auto border-b border-slate-100 px-3 py-2">
                {[...current.members].sort((a, b) => (b.online ?? 0) - (a.online ?? 0)).map(m => (
                  <li key={m.id} className="flex items-center gap-2 py-1 text-sm text-slate-700">
                    <Avatar name={m.name} src={m.avatar} size={26} />
                    <Link href={`/membres/${m.id}`} className="min-w-0 flex-1 truncate hover:underline">{m.name}</Link>
                    <span className={`text-xs ${m.online ? "font-semibold text-green-600" : "text-slate-400"}`}>
                      {m.online ? "En ligne" : lastSeen(m.last_seen)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex-1 space-y-2 overflow-y-auto bg-slate-50 p-4">
              {messages.map(m => {
                const mine = m.user_id === meId;
                const mineReaction = reactions.find(r => r.message_id === m.id && r.user_id === meId)?.emoji;
                const grouped = REACTIONS.map(emoji => ({ emoji, list: reactions.filter(r => r.message_id === m.id && r.emoji === emoji) }))
                  .filter(g => g.list.length);
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                    <div className={`flex max-w-full items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
                    <div className={`min-w-0 max-w-[80%] break-words rounded-2xl px-4 py-2 text-sm shadow-sm ${mine ? "rounded-br-md bg-gradient-to-r from-brand-600 to-brand-500 text-white" : "rounded-bl-md bg-white text-slate-800"}`}>
                      {!mine && !!active.is_group && <p className="mb-0.5 text-[11px] font-bold text-brand-600"><span className="mr-1 inline-block align-middle"><Avatar name={m.author_name} src={m.author_avatar} size={20} /></span>{m.author_name}</p>}
                      {m.attachment_kind === "image" && (
                        <button onClick={() => setPhoto(m.attachment_url)} className="block">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={m.attachment_url} alt="Photo" className="max-h-64 rounded-xl object-cover" />
                        </button>
                      )}
                      {m.attachment_kind === "video" && <video src={m.attachment_url} controls preload="metadata" className="max-h-64 w-full rounded-xl" />}
                      {m.attachment_kind === "voice" && <audio src={m.attachment_url} controls preload="metadata" className="w-60 max-w-full" />}
                      {m.attachment_kind === "file" && (
                        <a href={m.attachment_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-semibold underline">
                          <FileText size={18} className="shrink-0" /><span className="break-all">{m.attachment_name}</span>
                        </a>
                      )}
                      {!!m.content && <p className="whitespace-pre-wrap">{m.content}</p>}
                      <p className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/70" : "text-slate-400"}`}>
                        {!!m.edited_at && <span>modifié</span>}
                        {new Date(m.created_at + "Z").toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                        {mine && (readers(m.id) > 0
                          ? <CheckCheck size={13} aria-label="Lu" className="text-white" />
                          : <Check size={13} aria-label="Envoyé" />)}
                        {mine && !!current?.is_group && m.id === lastMine && readers(m.id) > 0 && <span>Vu par {readers(m.id)}</span>}
                      </p>
                    </div>
                    <button type="button" onClick={() => setMenuFor(menuFor === m.id ? null : m.id)}
                      aria-label="Réagir ou modifier" aria-expanded={menuFor === m.id}
                      className="shrink-0 rounded-full p-1.5 text-slate-400 hover:text-brand-600">
                      <SmilePlus size={16} />
                    </button>
                    </div>
                    {menuFor === m.id && (
                      <div className="card mt-1 flex flex-wrap items-center gap-1 p-1">
                        {REACTIONS.map(emoji => (
                          <button key={emoji} type="button" onClick={() => react(m.id, emoji)} aria-pressed={mineReaction === emoji}
                            className={`rounded-full px-1.5 py-1 text-lg ${mineReaction === emoji ? "bg-brand-100" : ""}`}>
                            {emoji}
                          </button>
                        ))}
                        {mine && !!m.content && (
                          <button type="button" onClick={() => startEdit(m)} className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-brand-600">
                            <Pencil size={14} /> Modifier
                          </button>
                        )}
                      </div>
                    )}
                    {grouped.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {grouped.map(g => (
                          <button key={g.emoji} type="button" onClick={() => react(m.id, g.emoji)}
                            title={g.list.map(r => r.name).join(", ")}
                            className={`rounded-full border px-2 py-0.5 text-xs ${mineReaction === g.emoji ? "border-brand-400 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600"}`}>
                            {g.emoji} {g.list.length}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
            {(error || busy) && (
              <p role="status" className={`px-3 pt-2 text-xs ${error ? "text-red-500" : "text-slate-400"}`}>{error || "Envoi en cours…"}</p>
            )}
            {editing && (
              <div className="flex items-center justify-between border-t border-slate-100 px-3 pt-2 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><Pencil size={13} /> Modification du message</span>
                <button type="button" onClick={cancelEdit} className="font-semibold text-brand-600">Annuler</button>
              </div>
            )}
            {recording ? (
              <div className="flex items-center gap-3 border-t border-slate-100 p-3">
                <button onClick={() => stopRecording(false)} aria-label="Annuler le message vocal" className="rounded-lg p-2 text-red-500 hover:bg-slate-100">
                  <Trash2 size={18} />
                </button>
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
                <span className="flex-1 text-sm text-slate-700">
                  Enregistrement {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
                </span>
                <button onClick={() => stopRecording(true)} aria-label="Envoyer le message vocal" className="btn-primary !px-4">
                  <Send size={16} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 border-t border-slate-100 p-3">
                <input ref={fileRef} type="file" accept={ACCEPT} onChange={pickFile} className="hidden" />
                <button onClick={() => fileRef.current?.click()} disabled={busy || !!editing} aria-label="Joindre une photo ou un document"
                  className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50">
                  <Paperclip size={20} />
                </button>
                <input ref={inputRef} className="input min-w-0" placeholder="Écrire un message…" value={draft}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()} />
                {draft.trim() || editing ? (
                  <button onClick={sendMessage} aria-label={editing ? "Enregistrer la modification" : "Envoyer"} className="btn-primary !px-4">
                    {editing ? <Check size={16} /> : <Send size={16} />}
                  </button>
                ) : (
                  <button onClick={startRecording} disabled={busy} aria-label="Enregistrer un message vocal" className="btn-primary !px-4">
                    <Mic size={16} />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {photo && <Lightbox images={photos} start={Math.max(0, photos.indexOf(photo))} onClose={() => setPhoto(null)} />}

      {/* Nouvelle conversation */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowNew(false)}>
          <div className="card w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-800">Nouvelle conversation</h2>
              <button onClick={() => setShowNew(false)} className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button onClick={() => setIsGroup(false)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${!isGroup ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>
                <User size={14} /> Privé
              </button>
              <button onClick={() => setIsGroup(true)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${isGroup ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>
                <Users size={14} /> Groupe
              </button>
            </div>
            {isGroup ? (
              <>
                <input className="input mb-2" placeholder="Nom du groupe (ex: Pupitre Soprano)"
                  value={groupName} onChange={e => setGroupName(e.target.value)} />
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  Tous les membres de la chorale ({users.length + 1}) seront automatiquement ajoutés au groupe.
                </p>
              </>
            ) : (
              <>
                <p className="mb-2 text-xs font-semibold text-slate-500">Choisir un membre :</p>
                <div className="mb-4 max-h-56 space-y-1 overflow-y-auto">
                  {users.map(u => {
                    const checked = selected.includes(u.id);
                    return (
                      <button key={u.id}
                        onClick={() => setSelected(prev => checked ? [] : [u.id])}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition ${checked ? "bg-brand-50 text-brand-700" : "hover:bg-slate-50"}`}>
                        <div className={`flex h-5 w-5 items-center justify-center rounded-full border ${checked ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"}`}>
                          {checked && <Check size={12} />}
                        </div>
                        <Avatar name={u.name} src={(u as { avatar?: string }).avatar} size={30} />
                        <span className="font-medium">{u.name}<span className="ml-2 text-xs text-slate-400">{(u as { voice?: string }).voice}</span></span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <button onClick={createConversation} className="btn-primary w-full"
              disabled={isGroup ? !groupName.trim() : selected.length === 0}>
              {isGroup ? "Créer le groupe (tous les membres)" : "Démarrer la discussion"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
