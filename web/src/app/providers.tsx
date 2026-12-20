"use client";

import { App, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import { antdTheme, type ThemeMode } from "./theme";
import { ThemeModeProvider } from "./themeMode";

// Built once: antd recomputes its styles whenever the theme object changes.
const THEMES = { light: antdTheme("light"), dark: antdTheme("dark") };

export default function Providers({ initialMode, children }: { initialMode: ThemeMode; children: React.ReactNode }) {
  return (
    <ThemeModeProvider initialMode={initialMode}>
      {(mode) => (
        <ConfigProvider theme={THEMES[mode]} locale={viVN}>
          <App>{children}</App>
        </ConfigProvider>
      )}
    </ThemeModeProvider>
  );
}
