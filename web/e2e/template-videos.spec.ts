import { expect, test } from "@playwright/test";
import { loginAsSeed, resetDatabase } from "./helpers";

// The "Video mẫu" hub (docs/decisions/2026-12-19-video-mau-hub.md): cards of the code templates and the two Build PC
// series on the left, the picked card's form or action on the right.
test.beforeEach(() => resetDatabase());

test("the hub shows the four cards and the picked template's form", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  for (const name of ["Mặt cắt 2D", "Huyền thoại phần cứng 3D", "Săn sale build PC", "So sánh 2 sản phẩm"]) {
    await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  }
  const mat = page.getByRole("button", { name: /Mặt cắt 2D/ });
  await mat.click();
  await expect(page).toHaveURL(/\?mau=mat-cat-2d/);
  await expect(mat).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: /Ý tưởng/ })).toBeVisible();
});

test("the Build PC filter keeps the two series; Săn sale links to the Build PC screen", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  await page.getByText("Build PC", { exact: true }).click();
  await expect(page.getByRole("button", { name: /Mặt cắt 2D/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Săn sale build PC/ }).click();
  await expect(page.getByRole("link", { name: "Mở Cấu hình Build PC" })).toHaveAttribute("href", "/buildpc");
});

test("So sánh opens the compare dialog", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  await page.getByRole("button", { name: /So sánh 2 sản phẩm/ }).click();
  await page.getByRole("button", { name: "Tạo video so sánh" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
