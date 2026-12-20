import { expect, test } from "@playwright/test";
import { loginAsSeed, resetDatabase } from "./helpers";

test.beforeEach(() => resetDatabase());

test("Gemini trên máy: says how to start a machine, then shows the machine listening", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/settings/ai");
  await page.getByText("Gemini trên máy (Gemini CLI)", { exact: true }).first().click();
  const card = page.getByTestId("provider-gemini_local");
  await expect(card.getByText("Chưa có máy nào đang chạy Gemini")).toBeVisible();
  await expect(card.getByText("--gemini", { exact: true })).toBeVisible();
  await expect(card.getByText(/^Để trống: auto \(hoặc pro, flash/)).toBeVisible();
  await card.getByRole("button", { name: "Kiểm tra kết nối" }).click();
  await expect(page.getByText(/python -m reels_api node --gemini/)).toBeVisible();

  // A machine asks for Gemini's prompts with its token, as `node --gemini` does.
  const origin = new URL(page.url()).origin;
  const made = await page.request.post("/api/render-nodes", { data: { name: "Máy E2E" }, headers: { Origin: origin } });
  const token = (await made.json()).token;
  const claim = await page.request.post("/api/node/write/claim", {
    data: { engine: "gemini" },
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(await claim.json()).toEqual({ id: null });

  await page.reload();
  await page.getByText("Gemini trên máy (Gemini CLI)", { exact: true }).first().click();
  await expect(page.getByTestId("provider-gemini_local").getByText("Đang có máy chạy Gemini: Máy E2E")).toBeVisible();
  await page.getByTestId("provider-gemini_local").getByRole("button", { name: "Kiểm tra kết nối" }).click();
  await expect(page.getByText("Có máy đang chạy Gemini, sẵn sàng viết")).toBeVisible();

  // The screen's own guide says how to start a machine for each program.
  await page.getByRole("button", { name: "Hướng dẫn" }).click();
  await expect(page.getByRole("heading", { name: /AI viết kịch bản bằng máy của thành viên/ })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Gemini trên máy (Gemini CLI):", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/settings/render-nodes");
  await expect(page.getByText("Đang chạy Gemini")).toBeVisible();
  await expect(page.getByText("Đang chạy Claude")).toHaveCount(0);
});
