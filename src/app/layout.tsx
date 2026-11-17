import type { Metadata } from "next";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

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
  return <html lang="en"><body><TooltipProvider><Toaster position="bottom-right" closeButton />{children}</TooltipProvider></body></html>;
}
