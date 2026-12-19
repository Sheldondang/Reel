import { expect, test } from "@playwright/test";
import { loginAsSeed, resetDatabase } from "./helpers";

// The "Video mẫu" hub (docs/decisions/2026-12-19-video-mau-hub.md, 2026-12-19-video-mau-all-series.md): cards of the code
// templates and of every series on the left, the picked card's form or actions on the right.
test.beforeEach(() => resetDatabase());

test("the hub shows the template and series cards and the picked template's form", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  for (const name of [
    "Mặt cắt 2D",
    "Huyền thoại phần cứng 3D",
    "Săn sale build PC",
    "So sánh 2 sản phẩm",
    "Giải đáp thắc mắc Build PC",
  ]) {
    await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  }
  const mat = page.getByRole("button", { name: /Mặt cắt 2D/ });
  await mat.click();
  await expect(page).toHaveURL(/\?mau=mat-cat-2d/);
  await expect(mat).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: /Ý tưởng/ })).toBeVisible();
});

test("the Series filter keeps only series; Săn sale links to the Build PC screen", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  await page.locator(".ant-segmented").getByText("Series", { exact: true }).click();
  await expect(page.getByRole("button", { name: /Mặt cắt 2D/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Giải đáp thắc mắc Build PC/ })).toBeVisible();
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

test("a series card makes a video, and its switch turns the series off and on", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=giai_dap");
  const panel = page.getByRole("complementary", { name: "Mẫu đang chọn" });
  await panel.getByRole("button", { name: "Tạo video" }).click();
  await expect(page.getByRole("dialog", { name: /Tạo video: Giải đáp thắc mắc Build PC/ })).toBeVisible();
  await page.keyboard.press("Escape");

  await panel.getByRole("switch").click();
  await expect(panel.getByText(/Đang tắt/)).toBeVisible();
  await expect(panel.getByRole("button", { name: "Tạo video" })).toBeDisabled();
  await panel.getByRole("switch").click();
  await expect(panel.getByRole("button", { name: "Tạo video" })).toBeEnabled();
  await expect(panel.getByRole("button", { name: "Sửa cấu hình" })).toBeVisible();
});

test("the old Series screen lands on Video mẫu with the series filter on", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/series");
  await expect(page).toHaveURL(/\/template-videos\?loc=series/);
  await expect(page.getByRole("button", { name: /Mặt cắt 2D/ })).toHaveCount(0);
  await expect(page.getByText("Lịch tuần của series")).toBeVisible();
});
