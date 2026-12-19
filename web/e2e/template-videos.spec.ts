import { expect, test } from "@playwright/test";
import { loginAsSeed, resetDatabase } from "./helpers";

// The "Video mẫu" hub (docs/decisions/2026-12-19-video-mau-hub.md): cards of the code templates and the two Build PC
// series on the left, the picked card's form or action on the right.
test.beforeEach(() => resetDatabase());

test("the Mẫu tab shows the templates and the picked template's form; Series has the two series", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  for (const name of ["Mặt cắt 2D", "Huyền thoại phần cứng 3D"]) {
    await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  }
  const mat = page.getByRole("button", { name: /Mặt cắt 2D/ });
  await mat.click();
  await expect(page).toHaveURL(/\?mau=mat-cat-2d/);
  await expect(mat).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: /Ý tưởng/ })).toBeVisible();
  await page.getByTitle("Series").click();
  for (const name of ["Săn sale build PC", "So sánh 2 sản phẩm"]) {
    await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  }
});

test("the form opens on AI, the choice follows the link and changes the URL, the tick changes the main button", async ({
  page,
}) => {
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=mat-cat-2d");
  await expect(page).toHaveURL(/dung=ai/);
  await expect(page.getByRole("button", { name: /Dựng bằng AI/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: /Ý tưởng/ }).fill("Bếp Hoàng Cầm");
  await page.getByRole("button", { name: /Dựng bằng code/ }).click();
  await expect(page).toHaveURL(/dung=code/);
  await expect(page.getByRole("textbox", { name: /Ý tưởng/ })).toHaveValue("Bếp Hoàng Cầm");
  await expect(page.getByRole("button", { name: "Viết kịch bản" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Chạy tự động đến Chờ duyệt" }).check();
  await expect(page.getByRole("button", { name: "Tạo video" })).toBeVisible();
});

test("a missing idea is reported in place and nothing is sent", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=mat-cat-2d");
  await page.getByRole("button", { name: "Viết kịch bản" }).click();
  await expect(page.getByText("Nhập ý tưởng trước")).toBeVisible();
  await expect(page).toHaveURL(/template-videos\?/);
});

test("the Series tab keeps the two series; Săn sale links to the Build PC screen", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  await page.getByTitle("Series").click();
  await expect(page.getByRole("button", { name: /Mặt cắt 2D/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Săn sale build PC/ }).click();
  await expect(page.getByRole("link", { name: "Mở Cấu hình Build PC" })).toHaveAttribute("href", "/buildpc");
});

test("So sánh opens the compare dialog", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  await page.getByTitle("Series").click();
  await page.getByRole("button", { name: /So sánh 2 sản phẩm/ }).click();
  await page.getByRole("button", { name: "Tạo video so sánh" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
