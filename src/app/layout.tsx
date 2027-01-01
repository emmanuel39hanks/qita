import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

/** Apple's font may not be served to other devices, so they get Inter. Apple devices never download it. */
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: "Qita, what is the best thing to build here?",
  description:
    "Click a piece of land in Dubai, Riyadh or Jeddah and see which building would leave the highest land value, and why.",
};
export const viewport: Viewport = { themeColor: "#f4f5f2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
