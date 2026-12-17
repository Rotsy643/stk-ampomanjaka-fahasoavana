import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSessionUser } from "@/lib/auth";

const EXT = /\.(jpe?g|png|gif|webp|mp4|webm|mov|mp3|wav|ogg|oga|opus|m4a|aac|flac|weba|pdf|docx?|xlsx?|pptx?|txt)$/i;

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
          allowedContentTypes: [
            "image/*", "video/*", "audio/*", "application/pdf", "text/plain",
            "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          ],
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
