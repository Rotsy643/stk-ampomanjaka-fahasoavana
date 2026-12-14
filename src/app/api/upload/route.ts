import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { withUser } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export function POST(req: Request) {
  return withUser(async () => {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "Aucun fichier" }, { status: 400 });
    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.length > 60 * 1024 * 1024) {
      return NextResponse.json({ error: "Fichier trop volumineux (max 60 Mo)" }, { status: 413 });
    }
    const ext = path.extname(file.name).toLowerCase().slice(0, 10) || "";
    const kindDir = file.type.startsWith("video/") ? "videos"
      : file.type.startsWith("audio/") ? "audios"
      : file.type === "application/pdf" ? "pdfs"
      : "images";
    const dir = path.join(process.cwd(), "data", "uploads", kindDir);
    fs.mkdirSync(dir, { recursive: true });
    const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    fs.writeFileSync(path.join(dir, name), buf);
    return NextResponse.json({ url: `/api/files/${kindDir}/${name}`, type: file.type });
  });
}
