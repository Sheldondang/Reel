import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { loginAsSeed, resetDatabase, sideTab } from "./helpers";

// A finished MP4 whose words and music are already in it: its page only posts it
// (docs/decisions/2026-12-23-complete-upload-page.md).
test.beforeEach(() => resetDatabase());

/** Sends a small real MP4, as "Import MP4" does, and opens its page. */
async function sendMp4(page: Page, fields: Record<string, string>) {
  const file = path.join(os.tmpdir(), `e2e-complete-${process.pid}.mp4`);
  execFileSync("ffmpeg", [
    ...["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=10:duration=16"],
    ...["-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast", "-crf", "40", file],
  ]);
  const { topics } = (await (await page.request.get("/api/knowledge")).json()) as { topics: { id: number }[] };
  const answer = await page.request.post("/api/videos/upload", {
    headers: { Origin: "http://localhost:3100" },
    multipart: {
      knowledge_topic_id: String(topics[0].id),
      ...fields,
      file: { name: "video.mp4", mimeType: "video/mp4", buffer: fs.readFileSync(file) },
    },
  });
  expect(answer.status(), await answer.text()).toBe(201);
  await page.goto(`/videos/${((await answer.json()) as { id: number }).id}`);
  await expect(page.getByTestId("uploaded-player")).toBeVisible();
}

test("a video sent from Video mẫu keeps only its player, posting, comments and products", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAsSeed(page);
  await sendMp4(page, { idempotency_key: "matcat-7-v1", title: "Ráp PC", caption: "Caption có sẵn" });
  await expect(page.getByRole("button", { name: "Thay MP4" })).toBeVisible();
  await expect(page.getByTestId("upload-edit")).toHaveCount(0);
  await expect(page.getByText("Chữ trên video")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Xuất video" })).toHaveCount(0);
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue("Caption có sẵn");
  await sideTab(page, "Bình luận & Sản phẩm");
  await expect(page.getByLabel("Dòng khảo sát")).toBeVisible();
});

test("any other finished MP4 still takes words, music and effects", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAsSeed(page);
  await sendMp4(page, { title: "Video aff" });
  await expect(page.getByTestId("upload-edit")).toBeVisible();
  await expect(page.getByRole("button", { name: "Thêm chữ" })).toBeVisible();
});
