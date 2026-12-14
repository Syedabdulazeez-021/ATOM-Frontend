import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Michroma } from "next/font/google";
import { LogoGradient } from "@/components/atom/logo";
import { Starfield } from "@/components/atom/starfield";
import { Toaster } from "@/components/ui/toaster";
import { Preferences } from "@/components/atom/preferences";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Only for the word "ATOM" in the logo. */
const michroma = Michroma({
  variable: "--font-michroma",
  weight: "400",
  subsets: ["latin"],
});

export const viewport: Viewport = { colorScheme: "dark", themeColor: "#030305" };

export const metadata: Metadata = {
  title: { default: "ATOM", template: "%s | ATOM" },
  description: "An AI companion that works through your goal with you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${michroma.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <LogoGradient />
        <Preferences />
        <Starfield />
        <Toaster>{children}</Toaster>
      </body>
    </html>
  );
}
