import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { isStoredUrl, deleteStoredFile } from "@/lib/storage";

type SongRow = { id: number; created_by: number | null; solfa_path: string; playback_path: string };

// Un chant peut être modifié ou supprimé par celui qui l'a ajouté, et par l'administrateur
async function loadForUser(id: string, user: { id: number; role: string }) {
  const song = (await db.prepare("SELECT id, created_by, solfa_path, playback_path FROM songs WHERE id = ?").get(Number(id))) as SongRow | undefined;
  if (!song) return { error: NextResponse.json({ error: "Chant introuvable" }, { status: 404 }) };
  if (user.role !== "admin" && song.created_by !== user.id) {
    return { error: NextResponse.json({ error: "Seuls l'auteur du chant et l'administrateur peuvent le modifier ou le supprimer" }, { status: 403 }) };
  }
  return { song };
}

// Efface un fichier du stockage s'il n'est plus utilisé par un autre chant
async function releaseFile(url: string, exceptSongId: number) {
  if (!url) return;
  const used = await db.prepare("SELECT 1 FROM songs WHERE id != ? AND (solfa_path = ? OR playback_path = ?)").get(exceptSongId, url, url);
  if (!used) await deleteStoredFile(url);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const found = await loadForUser(id, user);
    if (found.error) return found.error;
    const song = found.song!;
    const body = await req.json();
    const title = String(body.title || "").trim().slice(0, 200);
    const solfa = String(body.solfa_path || "");
    const playback = String(body.playback_path || "");
    if (!title) return NextResponse.json({ error: "Le titre est requis" }, { status: 400 });
    if ((solfa && !isStoredUrl(solfa)) || (playback && !isStoredUrl(playback))) {
      return NextResponse.json({ error: "Fichier non valide" }, { status: 400 });
    }
    await db.prepare(`
      UPDATE songs SET title = ?, category = ?, tonality = ?, lyrics = ?, solfa_path = ?, playback_path = ? WHERE id = ?
    `).run(title, String(body.category || "").trim().slice(0, 60) || "Autre", String(body.tonality || "").slice(0, 10),
      String(body.lyrics || ""), solfa, playback, song.id);
    // Les anciens fichiers remplacés ou retirés sont effacés du stockage
    if (song.solfa_path !== solfa) await releaseFile(song.solfa_path, song.id);
    if (song.playback_path !== playback) await releaseFile(song.playback_path, song.id);
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const found = await loadForUser(id, user);
    if (found.error) return found.error;
    const song = found.song!;
    await db.prepare("DELETE FROM schedule WHERE song_id = ?").run(song.id);
    await db.prepare("DELETE FROM songs WHERE id = ?").run(song.id);
    await releaseFile(song.solfa_path, song.id);
    await releaseFile(song.playback_path, song.id);
    return NextResponse.json({ ok: true });
  });
}
