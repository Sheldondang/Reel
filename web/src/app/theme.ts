import { theme as antdThemes, type ThemeConfig } from "antd";

/**
 * The app's two palettes, light (the default) and dark, with the same roles. Each member picks one with the button
 * beside their avatar at the foot of the menu; every screen follows it.
 *
 * Light is the orange of the app's icon (src/app/icon.svg), used the way the icon uses it: the orange as a fill with
 * white on it (primary buttons), and a deeper orange of the same hue wherever the brand colour is text or a thin mark
 * on white (links, tabs, switches, checkboxes, focus), since the icon's orange is too light for small text on white.
 *
 * Dark is a warm near-black (page #111110, cards #1A1A18): the orange is a fill with dark text on it (white on that
 * orange is only about 2.9:1), and a lighter orange is the text and thin-mark colour.
 *
 * Orange is kept for two jobs only, the main action and where you are, so it still points at something. Everything
 * informational (a running job, a note, "processing") is a quiet slate blue, and statuses are a dot and a word
 * (StatusText), not a tinted tag.
 *
 * Components take colours from `COLORS` (or antd's tokens), never a hex of their own: `COLORS.primary` is
 * `var(--rs-primary)`, a CSS variable whose value follows the mode, so one `style={{ color: COLORS.primary }}` is right
 * in both. Where a real hex is needed (antd's theme, a contrast sum), read `LIGHT` or `DARK` through `useThemeMode()`.
 */
export const LIGHT = {
  /** The brand as text or a thin mark on the surface: about 5:1 against white. */
  primary: "#C2410C",
  /** The brand as a fill, `brandInk` on it: the middle of the icon's gradient. */
  brand: "#F5551F",
  brandHover: "#FF6B35",
  brandActive: "#DC4815",
  brandInk: "#FFFFFF",
  /** A selected card, an active row, a drop zone being dragged over. */
  primaryBg: "#FFF2EB",
  primaryBorder: "#FDBB98",
  text: "#1F2328",
  textSecondary: "#5F6670",
  /** The quietest text (small labels, times): only at 12 px or more. Light has no step below `textSecondary`. */
  textTertiary: "#5F6670",
  border: "#E7E8EA",
  /** The border of an input or a default button: a step stronger than a card's. */
  borderStrong: "#D9DBDF",
  /** The page behind cards and the side panel. */
  layout: "#F6F6F7",
  surface: "#FFFFFF",
  /** What floats above a card: a dropdown, a popover, a modal. */
  elevated: "#FFFFFF",
  /** An empty or inactive area inside a card (no photo yet, an empty timeline segment), a table's head row. */
  muted: "#F8F8F9",
  /** The selected menu item and other "you are here" fills: a grey a step darker than a hover. */
  selected: "#EEEFF1",
  /** Information that is not the brand: a running job, a note. */
  info: "#3B6A9A",
  infoBg: "#F1F5F9",
  infoBorder: "#CBD8E6",
  /** Needs the member to do something more: a draft to post, a channel to make public. */
  warning: "#E0A100",
  /** Done, out, passed: the green of a result line and of a post's toast edge. */
  success: "#16A34A",
  /** Failed: the red of a result line and of a toast edge. */
  danger: "#E5484D",
  /** The light fills and borders of a check result, a step apart so red, yellow and green read at a glance. */
  dangerBg: "#FFF1F0",
  dangerBorder: "#FFA39E",
  warningBg: "#FFFBE6",
  warningBorder: "#FFE58F",
  successBg: "#F6FFED",
  successBorder: "#B7EB8F",
} as const;

export type ColorRole = keyof typeof LIGHT;
export type Palette = Record<ColorRole, string>;

/** The same roles on a warm near-black. Every text colour here is at least 4.5:1 on `surface` and `muted`. */
export const DARK = {
  primary: "#FF8A57",
  brand: "#FF6B2C",
  brandHover: "#FF8A57",
  brandActive: "#E85A1E",
  brandInk: "#1A0B03",
  primaryBg: "#3A1E10",
  primaryBorder: "#7A3A1C",
  text: "#EDEBE4",
  textSecondary: "#B4B1A7",
  textTertiary: "#8F8C84",
  border: "#2E2E2A",
  borderStrong: "#3A3A35",
  layout: "#111110",
  surface: "#1A1A18",
  elevated: "#22221F",
  muted: "#22221F",
  selected: "#2A2A26",
  info: "#8DB4DD",
  infoBg: "#16222F",
  infoBorder: "#2B4560",
  warning: "#F2C94C",
  success: "#5DD39E",
  danger: "#FF6464",
  dangerBg: "#2C1414",
  dangerBorder: "#6B2A2A",
  warningBg: "#2A2310",
  warningBorder: "#5C4A1A",
  successBg: "#12261C",
  successBorder: "#24503A",
} as const satisfies Palette;

export type ThemeMode = "light" | "dark";

export const PALETTES: Record<ThemeMode, Palette> = { light: LIGHT, dark: DARK };

/** Where the member's choice is kept: localStorage (and a cookie of the same name, so the server renders it too). */
export const THEME_KEY = "rs-theme";

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

/** `primaryBg` -> `--rs-primary-bg`. */
export function colorVariable(role: ColorRole): string {
  return `--rs-${role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

const ROLES = Object.keys(LIGHT) as ColorRole[];

/** Each role as its CSS variable: `COLORS.primary === "var(--rs-primary)"`. */
export const COLORS = Object.fromEntries(ROLES.map((role) => [role, `var(${colorVariable(role)})`])) as Record<
  ColorRole,
  string
>;

function declarations(palette: Palette): string {
  return ROLES.map((role) => `${colorVariable(role)}:${palette[role]};`).join("");
}

/**
 * The two palettes as CSS variables, written into the page's <head> by the root layout, so the variables and the
 * tables above can never drift apart. Light is also the value with no `data-theme` at all.
 */
export function paletteCss(): string {
  return (
    `:root,[data-theme="light"]{${declarations(LIGHT)}}` +
    `[data-theme="dark"]{${declarations(DARK)}color-scheme:dark;}`
  );
}

/** Sets `data-theme` on <html> from the saved choice before the first paint (a cookie may be missing or stale). */
export const THEME_BOOT_SCRIPT =
  `(function(){try{var t=localStorage.getItem("${THEME_KEY}");` +
  `if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);` +
  `document.cookie="${THEME_KEY}="+t+";path=/;max-age=31536000;samesite=lax"}}catch(e){}})()`;

/** The browser's bar colour in each mode: the brand in light (as before), the page itself in dark. */
export const THEME_COLOR: Record<ThemeMode, string> = { light: LIGHT.brand, dark: DARK.layout };

export const FONT_FAMILY = "var(--font-app), -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/** Ant Design's theme for a mode. antd derives shades from these, so they are real hex values, not CSS variables. */
export function antdTheme(mode: ThemeMode): ThemeConfig {
  const dark = mode === "dark";
  const c = PALETTES[mode];
  return {
    algorithm: dark ? antdThemes.darkAlgorithm : antdThemes.defaultAlgorithm,
    token: {
      colorPrimary: c.primary,
      // Info (job banners, notes) is a quiet slate blue, so orange is left for the main action and the current place.
      colorInfo: c.info,
      colorInfoBg: c.infoBg,
      colorInfoBgHover: dark ? "#1C2B3B" : "#E6EDF5",
      colorInfoBorder: c.infoBorder,
      colorInfoBorderHover: dark ? "#3A5A7A" : "#AFC4DA",
      colorInfoText: c.info,
      colorLink: c.primary,
      colorText: c.text,
      colorTextSecondary: c.textSecondary,
      colorBgLayout: c.layout,
      colorBorder: c.borderStrong,
      colorBorderSecondary: c.border,
      ...(dark
        ? {
            colorBgBase: c.layout,
            colorTextBase: c.text,
            colorBgContainer: c.surface,
            colorBgElevated: c.elevated,
            colorFillSecondary: "#2A2A26",
            colorFillTertiary: "#22221F",
            colorFillQuaternary: "#1F1F1C",
            colorTextTertiary: c.textTertiary,
            colorTextDescription: c.textTertiary,
            colorTextPlaceholder: c.textTertiary,
            // Text on a solid fill (a red button, a count badge, a checkbox tick): white on these lighter fills is
            // under 3:1, the near-black of the orange buttons is over 5:1.
            colorTextLightSolid: c.brandInk,
            colorSuccess: c.success,
            colorWarning: c.warning,
            colorError: c.danger,
            colorSuccessBg: c.successBg,
            colorSuccessBorder: c.successBorder,
            colorWarningBg: c.warningBg,
            colorWarningBorder: c.warningBorder,
            colorWarningText: c.warning,
            colorErrorBg: c.dangerBg,
            colorErrorBorder: c.dangerBorder,
            colorErrorText: c.danger,
            colorPrimaryBg: c.primaryBg,
            colorPrimaryBorder: c.primaryBorder,
          }
        : {}),
      borderRadius: 8,
      borderRadiusLG: 12,
      borderRadiusSM: 6,
      controlHeight: 36,
      fontFamily: FONT_FAMILY,
      fontSize: 14,
      // Cards are told apart by their border, not by a shadow.
      boxShadowTertiary: "none",
    },
    components: {
      Layout: { siderBg: c.surface, headerBg: c.surface, bodyBg: c.layout },
      Menu: {
        // The selected item is a grey fill with the deep orange text: the place you are, without a block of colour.
        itemSelectedBg: c.selected,
        itemSelectedColor: c.primary,
        itemBorderRadius: 8,
        itemHeight: 40,
        activeBarBorderWidth: 0,
        // Submenus sit on the sider's own surface, indented, not in a grey block.
        subMenuItemBg: "transparent",
        itemHoverBg: c.muted,
        ...(dark ? { itemBg: c.surface, itemColor: c.textSecondary, groupTitleColor: c.textTertiary } : {}),
      },
      Button: {
        fontWeight: 500,
        primaryShadow: "none",
        defaultShadow: "none",
        dangerShadow: "none",
        // Primary buttons are filled with the icon's orange: white on it in light, near-black in dark.
        colorPrimary: c.brand,
        colorPrimaryHover: c.brandHover,
        colorPrimaryActive: c.brandActive,
        primaryColor: c.brandInk,
        // Default buttons turn the readable orange on hover.
        defaultHoverColor: c.primary,
        defaultHoverBorderColor: c.primary,
        defaultActiveColor: c.primary,
        defaultActiveBorderColor: c.primary,
        // Link buttons ("Mở tất cả", "Render lại") are text: the readable orange.
        colorLink: c.primary,
        ...(dark ? { defaultBg: c.surface, defaultBorderColor: c.border, defaultColor: c.text } : {}),
      },
      Card: { headerFontSize: 15, headerHeight: 52, ...(dark ? { colorBgContainer: c.surface } : {}) },
      Tabs: { titleFontSize: 14, horizontalItemGutter: 24 },
      Table: {
        headerBg: c.muted,
        headerColor: dark ? c.textTertiary : c.textSecondary,
        headerSplitColor: "transparent",
        ...(dark ? { rowHoverBg: "#20201D", borderColor: c.border } : {}),
      },
      Tag: { defaultBg: c.muted },
      Segmented: {
        ...(dark ? {} : { itemSelectedColor: c.primary }),
        // Dark: a pill bar whose chosen item is the light text colour with the page colour on it.
        ...(dark
          ? { trackBg: c.muted, itemSelectedBg: c.text, itemSelectedColor: c.layout, itemColor: c.textSecondary }
          : {}),
      },
      Modal: {
        titleFontSize: 17,
        ...(dark ? { contentBg: c.elevated, headerBg: c.elevated, footerBg: c.elevated } : {}),
      },
      Drawer: { footerPaddingBlock: 12, ...(dark ? { colorBgElevated: c.elevated } : {}) },
      Calendar: { itemActiveBg: c.layout },
      // Collapsible groups (Kho kiến thức, AI và nguồn tư liệu) read as cards, like every other card.
      Collapse: { headerBg: c.surface, contentBg: c.surface },
      ...(dark
        ? {
            Input: { colorBgContainer: c.surface, activeBg: c.surface, hoverBg: c.surface },
            Select: { colorBgContainer: c.surface, optionSelectedBg: c.selected },
            Alert: { colorInfoBg: c.infoBg },
          }
        : {}),
    },
  };
}
