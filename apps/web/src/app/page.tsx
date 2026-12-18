import type { Metadata } from "next";
import { landingFonts } from "@/components/landing/fonts";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = { title: { absolute: "ATOM — your AI companion" } };

/** Everyone lands here first, signed in or not. */
export default function HomePage() {
  return <LandingPage fontClasses={landingFonts} />;
}
