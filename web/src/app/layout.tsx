import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { Barlow_Condensed, Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import Providers from "./providers";
import "./globals.css";
import { isThemeMode, paletteCss, THEME_BOOT_SCRIPT, THEME_COLOR, THEME_KEY, type ThemeMode } from "./theme";

// Drawn for Vietnamese: its diacritics stack cleanly, unlike most system fonts. Served by the app itself.
const font = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-app",
});

// Dark mode only: page and section titles in condensed capitals, small figures in a monospace.
const display = Barlow_Condensed({
  subsets: ["vietnamese", "latin"],
  weight: ["700", "800"],
  display: "swap",
  variable: "--font-display",
});

const mono = JetBrains_Mono({
  subsets: ["vietnamese", "latin"],
  weight: ["500"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Reels Studio",
  description: "Công cụ nội bộ làm video dọc 9:16",
  // iOS ignores the manifest's icons and bar colour: it wants these.
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Reels Studio", statusBarStyle: "default" },
};

/** The member's light or dark choice, kept in a cookie so the server renders it and nothing flashes. */
async function savedMode(): Promise<ThemeMode> {
  const value = (await cookies()).get(THEME_KEY)?.value;
  return isThemeMode(value) ? value : "light";
}

export async function generateViewport(): Promise<Viewport> {
  return { width: "device-width", initialScale: 1, themeColor: THEME_COLOR[await savedMode()] };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const mode = await savedMode();
  return (
    <html
      lang="vi"
      data-theme={mode}
      className={`${font.variable} ${display.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: paletteCss() }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <AntdRegistry>
          <Providers initialMode={mode}>{children}</Providers>
        </AntdRegistry>
      </body>
    </html>
  );
}
