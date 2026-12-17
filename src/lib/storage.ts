import fs from "fs";
import path from "path";
import { del } from "@vercel/blob";

// Seuls les fichiers envoyés vers notre propre stockage sont acceptés (jamais un lien extérieur)
export const isStoredUrl = (u: string) =>
  u.startsWith("/api/files/") || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(u);

// Supprime un fichier du stockage pour libérer la place (sans bloquer s'il a déjà disparu)
export async function deleteStoredFile(url: string) {
  if (!url) return;
  try {
    if (url.startsWith("/api/files/")) {
      const parts = url.replace("/api/files/", "").split("/");
      if (!parts.some(p => p.includes("..") || p === "")) {
        fs.rmSync(path.join(process.cwd(), "data", "uploads", ...parts), { force: true });
      }
    } else {
      await del(url);
    }
  } catch {}
}
