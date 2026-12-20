import { expect, test, type Page } from "@playwright/test";
import { colorVariable, DARK, LIGHT, type ColorRole } from "../src/app/theme";
import { loginAsSeed, resetDatabase } from "./helpers";

test.beforeEach(() => resetDatabase());

const ROLES = Object.keys(LIGHT) as ColorRole[];

/** Every --rs-* variable as the page resolves it, upper-case hex. */
async function pageVariables(page: Page): Promise<Record<string, string>> {
  return page.evaluate((names) => {
    const style = getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim().toUpperCase()]));
  }, ROLES.map(colorVariable));
}

function expected(palette: Record<ColorRole, string>) {
  return Object.fromEntries(ROLES.map((role) => [colorVariable(role), palette[role].toUpperCase()]));
}

test("the light and dark palettes have the same roles", () => {
  expect(Object.keys(DARK).sort()).toEqual(Object.keys(LIGHT).sort());
});

test("the light/dark button switches every screen, is remembered, and says what it does", async ({ page }) => {
  await loginAsSeed(page);
  const html = page.locator("html");
  const toggle = page.getByTestId("theme-toggle");

  // Never chosen: light, with the light palette's values.
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(toggle).toHaveAttribute("aria-label", "Chuyển sang nền tối");
  expect(await pageVariables(page)).toEqual(expected(LIGHT));

  await toggle.click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-label", "Chuyển sang nền sáng");
  expect(await pageVariables(page)).toEqual(expected(DARK));
  expect(await page.evaluate(() => localStorage.getItem("rs-theme"))).toBe("dark");
  // The page itself turned dark, without a reload.
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 17, 16)");

  // Remembered: rendered dark from the first byte after a reload, and on another screen.
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.goto("/posts");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-label", "Chuyển sang nền sáng");

  await page.getByTestId("theme-toggle").click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-label", "Chuyển sang nền tối");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("the login page follows the choice saved on this browser", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("rs-theme", "dark"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 17, 16)");
});
