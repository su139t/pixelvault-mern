import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PixelVault — your image library",
  description: "A private, searchable image library backed by Telegram Saved Messages.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
