import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap" });

export const metadata: Metadata = {
  title: "PixelVault – Your Personal Photo Library",
  description: "A private photo library for storing, organizing, and finding your images.",
  icons: { icon: [{ url: "/brand/pixelvault-icon.svg", type: "image/svg+xml" }] },
  openGraph: {
    title: "PixelVault – Your Personal Photo Library",
    description: "A private photo library for storing, organizing, and finding your images.",
    siteName: "PixelVault",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}><body><TooltipProvider><Toaster position="bottom-right" closeButton />{children}</TooltipProvider></body></html>;
}
