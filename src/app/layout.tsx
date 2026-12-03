import type { Metadata, Viewport } from "next";
import { Inter, Mukta_Mahee } from "next/font/google";
import { Providers } from "@/components/Providers";
import { AppShell } from "@/components/shell/AppShell";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const muktaMahee = Mukta_Mahee({
  variable: "--font-mukta-mahee",
  subsets: ["gurmukhi", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AgroGrid",
  description: "Village feeder power and tubewell timings",
};

export const viewport: Viewport = {
  // Must be literal colors (meta tag), matching --background per scheme.
  themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#101010" }, { media: "(prefers-color-scheme: light)", color: "#FAFAFA" }],
  colorScheme: "light dark",
  viewportFit: "cover",
};

/**
 * Runs synchronously before first paint: reads stored preferences, validates
 * theme and language, and sets data-theme and lang on <html>. Any failure
 * (no storage, bad JSON, unknown values) falls back to day / en.
 * Then reads the Area_Selection (agrogrid.area.v1); with no valid substationId
 * and a path other than /setup, it redirects to /setup before paint (R41.2).
 */
const THEME_INIT_SCRIPT = `(function(){var t="day",l="en";try{var r=window.localStorage.getItem("agrogrid.preferences.v1");if(r){var p=JSON.parse(r);if(p&&typeof p==="object"){if(p.theme==="day"||p.theme==="night")t=p.theme;if(p.language==="pa"||p.language==="en")l=p.language;}}}catch(e){}var d=document.documentElement;d.setAttribute("data-theme",t);d.setAttribute("lang",l);var ok=false;try{var a=window.localStorage.getItem("agrogrid.area.v1");if(a){var s=JSON.parse(a);ok=!!s&&typeof s==="object"&&typeof s.substationId==="string"&&s.substationId.length>0;}}catch(e){}var w=window.location.pathname;if(!ok&&w!=="/setup"&&w!=="/setup/"&&!/^\\/(staff|operator|lineman)(\\/|$)/.test(w)){window.location.pathname="/setup";}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="day"
      suppressHydrationWarning
      className={`${inter.variable} ${muktaMahee.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}

