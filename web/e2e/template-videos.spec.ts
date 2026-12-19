import { expect, test } from "@playwright/test";
import { loginAsSeed, resetDatabase } from "./helpers";

// The "Video mẫu" hub (docs/decisions/2026-12-19-video-mau-hub.md, 2026-12-19-video-mau-all-series.md): cards of the code
// templates and of every series on the left, the picked card's form or actions on the right.
test.beforeEach(() => resetDatabase());

test("the Mẫu tab shows the templates and the picked template's form; Series has every series", async ({ page }) => {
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
  await page.locator(".ant-segmented").getByText("Series", { exact: true }).click();
  for (const name of ["Săn sale build PC", "So sánh 2 sản phẩm", "Giải đáp thắc mắc Build PC"]) {
    await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  }
});

test("the form opens on AI, the choice changes the URL, the tick changes the main button", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=mat-cat-2d");
  // The link has no `dung`: AI is shown, the address is left alone.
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

test("the Series tab keeps only series; Săn sale links to the Build PC screen", async ({ page }) => {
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
  await page.locator(".ant-segmented").getByText("Series", { exact: true }).click();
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

// Changing the card or the build mode only changes the address in the browser: no server round trip (`_rsc`), one change
// of the address, and the video list is not asked for again each time.
test("picking a card or a build mode does not go to the server", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=mat-cat-2d");
  await expect(page.getByRole("button", { name: /Dựng bằng AI/ })).toBeVisible();
  // An old link without `dung` is only read, not rewritten.
  await page.waitForTimeout(500);
  expect(page.url()).not.toContain("dung=");

  const rsc: string[] = [];
  const lists: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("_rsc=")) rsc.push(url);
    if (/\/api\/template-videos(\?|$)/.test(url)) lists.push(url);
  });
  const history = await page.evaluate(() => window.history.length);

  await page.getByRole("button", { name: /Huyền thoại phần cứng 3D/ }).click();
  await expect(page).toHaveURL(/mau=huyen-thoai-3d&dung=ai$/);
  await page.getByRole("button", { name: /Dựng bằng code/ }).click();
  await expect(page).toHaveURL(/mau=huyen-thoai-3d&dung=code$/);
  await page.getByRole("button", { name: /Mặt cắt 2D/ }).click();
  await expect(page).toHaveURL(/mau=mat-cat-2d&dung=ai$/);
  await page.waitForTimeout(500);

  expect(rsc).toEqual([]);
  expect(lists.length).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.history.length)).toBe(history);
});
