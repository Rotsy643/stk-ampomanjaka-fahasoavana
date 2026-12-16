import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Figtree } from "next/font/google";
import AppShell from "@/components/AppShell";
import { getSessionUser } from "@/lib/auth";

const font = Figtree({ subsets: ["latin", "latin-ext"] });
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export const metadata: Metadata = {
  title: "STK Ampomanjaka Fahasoavana",
  description: "Application de la chorale STK Ampomanjaka Fahasoavana",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "STK Ampomanjaka", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4b5563",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const showShell = !!user;
  return (
    <html lang="fr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className={font.className}>
        {showShell ? <AppShell user={user}>{children}</AppShell> : children}
      </body>
    </html>
  );
}
