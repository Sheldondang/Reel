"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isThemeMode, PALETTES, THEME_COLOR, THEME_KEY, type Palette, type ThemeMode } from "./theme";

type ThemeModeValue = {
  mode: ThemeMode;
  /** The real hex values of the current mode, for what cannot take a CSS variable. */
  palette: Palette;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
};

const ThemeModeContext = createContext<ThemeModeValue>({
  mode: "light",
  palette: PALETTES.light,
  setMode: () => {},
  toggle: () => {},
});

/** Light or dark, as the member chose with the button beside their avatar. */
export function useThemeMode(): ThemeModeValue {
  return useContext(ThemeModeContext);
}

/** Puts a mode on the page at once: <html data-theme>, the browser's bar colour, and the saved choice. */
function applyMode(mode: ThemeMode) {
  document.documentElement.setAttribute("data-theme", mode);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[mode]);
  document.cookie = `${THEME_KEY}=${mode};path=/;max-age=31536000;samesite=lax`;
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Private windows may refuse storage: the cookie still remembers it.
  }
}

export function ThemeModeProvider({
  initialMode,
  children,
}: {
  initialMode: ThemeMode;
  children: (mode: ThemeMode) => React.ReactNode;
}) {
  const [mode, setModeState] = useState<ThemeMode>(initialMode);

  // The server renders the cookie's choice; the <head> script may have found a different one in localStorage
  // (a cleared cookie), and the page's <html data-theme> is the truth.
  useEffect(() => {
    const onPage = document.documentElement.getAttribute("data-theme");
    if (isThemeMode(onPage) && onPage !== initialMode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync with what the boot script set
      setModeState(onPage);
    }
  }, [initialMode]);

  const setMode = useCallback((next: ThemeMode) => {
    applyMode(next);
    setModeState(next);
  }, []);

  const value = useMemo<ThemeModeValue>(
    () => ({
      mode,
      palette: PALETTES[mode],
      setMode,
      toggle: () => setMode(mode === "dark" ? "light" : "dark"),
    }),
    [mode, setMode],
  );

  return <ThemeModeContext.Provider value={value}>{children(mode)}</ThemeModeContext.Provider>;
}
