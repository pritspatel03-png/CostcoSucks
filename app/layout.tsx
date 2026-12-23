import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const head = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-head" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "costosucks",
  description: "Split household bills: scan the receipt, tap who had what, settle up.",
  appleWebApp: { capable: true, title: "costosucks", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/192.png", apple: "/icons/apple.png" },
  other: { "apple-mobile-web-app-capable": "yes" },
};

export async function generateViewport(): Promise<Viewport> {
  const white = (await cookies()).get("theme")?.value === "white";
  return { themeColor: white ? "#ffffff" : "#07112b", viewportFit: "cover" };
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "white" ? "white" : "midnight";
  return (
    <html lang="en" data-theme={theme} className={`${head.variable} ${body.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
