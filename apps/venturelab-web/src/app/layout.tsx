import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "VentureLab", template: "%s · VentureLab" },
  description: "Build smarter. Launch stronger. Develop business ideas into launch-ready ventures.",
};

export const viewport: Viewport = {
  themeColor: "#0a0f1c",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page depends on the session or on runtime configuration, so nothing
  // is prerendered at build time (where neither exists).
  await connection();
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
