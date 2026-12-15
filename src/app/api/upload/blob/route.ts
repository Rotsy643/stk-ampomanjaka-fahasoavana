import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSessionUser } from "@/lib/auth";

const EXT = /\.(jpe?g|png|gif|webp|mp4|webm|mov|mp3|wav|ogg|m4a|pdf)$/i;

export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        // Seuls les membres connectés peuvent envoyer, et seulement des images, vidéos, audios et PDF
        const user = await getSessionUser();
        if (!user) throw new Error("Non connecté");
        if (!EXT.test(pathname)) throw new Error("Type de fichier non autorisé");
        return {
          allowedContentTypes: ["image/*", "video/*", "audio/*", "application/pdf"],
          maximumSizeInBytes: 50 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
