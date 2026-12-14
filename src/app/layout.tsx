import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "STK Ampomanjaka Fahasoavana",
  description: "Application de la chorale STK Ampomanjaka Fahasoavana",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4749e8",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const showShell = !!user;
  return (
    <html lang="fr">
      <body>
        {showShell ? <AppShell user={user}>{children}</AppShell> : children}
      </body>
    </html>
  );
}
