import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "STK Ampomanjaka Fahasoavana",
    short_name: "STK Ampomanjaka",
    description: "Application de la chorale STK Ampomanjaka Fahasoavana",
    start_url: "/",
    display: "standalone",
    background_color: "#2a303a",
    theme_color: "#4b5563",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
