import { expect, test, type Page } from "@playwright/test";
import { loginAsSeed, resetDatabase, sideTab } from "./helpers";

// The "So sánh 2 sản phẩm" video (docs/decisions/2026-12-14-compare-video.md): its tab, the score that follows the order
// of the rounds, "Đổi A ↔ B", and the right half's photo on a split scene.
test.beforeEach(() => resetDatabase());

const round = (key: string, label: string, winner: string) => ({
  key,
  label,
  a: "1",
  b: "2",
  winner,
  source_a: "https://example.com/a",
  source_b: "https://example.com/b",
});

async function compareVideo(page: Page): Promise<number> {
  await loginAsSeed(page);
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const plain = { read: "Đọc.", keywords: ["bo mạch chủ"] };
  const made = await page.request.post("/api/compare-videos", {
    data: {
      knowledge_topic_id: knowledge.topics[0].id,
      compare: {
        format: "value",
        category: "mainboard",
        product_a: { name: "MSI PRO B760M-A WIFI DDR4", short: "B760M", price_deal: 1890000 },
        product_b: { name: "ASUS PRIME B650M-K", short: "B650M", price_deal: 2290000 },
        criteria: [round("price", "GIÁ", "a"), round("ram", "KHE RAM", "b"), round("wifi", "WIFI", "tie")],
        verdict: [{ need: "game nhiều", pick: "a" }],
      },
      title_scene: { keywords: ["bo mạch chủ"] },
      scenes: [
        { criterion_key: "price", ...plain },
        { criterion_key: "ram", ...plain },
        { criterion_key: "wifi", ...plain },
        { layout: "vs_verdict", ...plain },
        { text: "ANH EM CHỌN *A* HAY B?", ...plain },
      ],
    },
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(made.status()).toBe(201);
  return (await made.json()).id;
}

test("the tab shows the score after each round, follows a reorder, and swaps A and B", async ({ page }) => {
  const id = await compareVideo(page);
  await page.goto(`/videos/${id}`);
  await sideTab(page, "So sánh");
  const tab = page.getByTestId("compare-tab");
  // A wins the first round, B the second, a draw the third.
  await expect(tab.getByTestId("compare-score-0")).toHaveText("1 – 0");
  await expect(tab.getByTestId("compare-score-1")).toHaveText("1 – 1");
  await expect(tab.getByTestId("compare-score-2")).toHaveText("2 – 2");

  // Moving the second round up changes the running score at once, before anything is saved.
  await tab.getByTestId("compare-round-1").getByRole("button", { name: "Lên" }).click();
  await expect(tab.getByTestId("compare-score-0")).toHaveText("0 – 1");
  await expect(tab.getByTestId("compare-score-1")).toHaveText("1 – 1");
  await tab.getByRole("button", { name: "Lưu" }).click();
  await expect(tab.getByRole("button", { name: "Lưu" })).toBeDisabled();

  await tab.getByRole("button", { name: "Đổi A ↔ B" }).click();
  await expect(tab.getByLabel("Tên ngắn (trên màn hình) A")).toHaveValue("B650M");
});

test("a split scene takes the right half's photo by upload", async ({ page }) => {
  const id = await compareVideo(page);
  await page.goto(`/videos/${id}`);
  // A compare video opens on the series board; the scene cards are in the slide view.
  await page.getByRole("button", { name: "Xem dạng slide cũ" }).click();
  const slot = page.getByTestId("scene-image-b").first();
  await expect(slot.getByText("Chưa có ảnh nửa phải")).toBeVisible();
  await slot.getByTestId("scene-image-b-input").setInputFiles({
    name: "b.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(slot.getByAltText("Ảnh nửa phải")).toBeVisible();
});
