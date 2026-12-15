import { upload } from "@vercel/blob/client";

// En ligne (NEXT_PUBLIC_STORAGE=blob) : envoi direct vers Vercel Blob.
// Sur l'ordinateur : envoi vers /api/upload (dossier data/uploads).
export async function sendFile(file: File): Promise<{ url: string; type: string } | null> {
  try {
    if (process.env.NEXT_PUBLIC_STORAGE === "blob") {
      const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "";
      const blob = await upload(`uploads/${Date.now()}${ext}`, file, {
        access: "public",
        handleUploadUrl: "/api/upload/blob",
      });
      return { url: blob.url, type: file.type };
    }
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: form });
    if (!res.ok) return null;
    const { url, type } = await res.json();
    return { url, type };
  } catch {
    return null;
  }
}
