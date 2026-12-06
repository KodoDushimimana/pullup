import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-grotesk" });

export const metadata: Metadata = {
  title: "PullUp · What's on tonight in Kampala",
  description: "Which bars are open tonight, happy hours, deals and events, posted by the bars themselves.",
};

export const viewport: Viewport = { themeColor: "#0f0f12", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body className="font-sans antialiased">
        <div className="mx-auto flex min-h-dvh max-w-md flex-col">{children}</div>
      </body>
    </html>
  );
}
