import { Inter, Instrument_Serif } from "next/font/google";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

/** Only for the grey words in headlines. */
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  weight: "400",
  style: "italic",
  subsets: ["latin"],
});

/** The landing page's letters, also used by the account pages. */
export const landingFonts = `${inter.variable} ${instrument.variable}`;
