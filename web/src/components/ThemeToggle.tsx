"use client";

import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import { useThemeMode } from "@/app/themeMode";
import { COLORS } from "@/app/theme";

/**
 * The light/dark switch beside the account and the bell: a sun while dark (to go light), a moon while light. The
 * choice applies at once and stays on this browser (docs/decisions/2026-12-20-dark-mode.md).
 */
export default function ThemeToggle({ vertical = false }: { vertical?: boolean }) {
  const { mode, toggle } = useThemeMode();
  const label = mode === "dark" ? "Chuyển sang nền sáng" : "Chuyển sang nền tối";
  return (
    <Tooltip title={label} placement={vertical ? "right" : "top"}>
      <Button
        aria-label={label}
        data-testid="theme-toggle"
        onClick={toggle}
        icon={mode === "dark" ? <SunOutlined style={{ color: COLORS.warning }} /> : <MoonOutlined />}
        style={{ width: 32, height: 32, flex: "none", padding: 0 }}
      />
    </Tooltip>
  );
}
