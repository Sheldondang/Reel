import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { loginAsSeed, resetDatabase } from "./helpers";

// The "Video mẫu" hub (docs/decisions/2026-12-19-video-mau-hub.md, 2026-12-19-video-mau-all-series.md): cards of the code
// templates and of every series on the left, the picked card's form or actions on the right.
test.beforeEach(() => resetDatabase());

test("the Mẫu tab shows the templates and the picked template's form; Series has the series", async ({ page }) => {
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
  for (const name of ["Săn sale build PC", "Giải đáp thắc mắc Build PC"]) {
    await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  }
});

test("every card shows a demo picture, and a template plays its sample under the pointer", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  const cards = page.locator(".hub-card");
  const missing = () =>
    cards.evaluateAll((all) =>
      all.filter((card) => !card.querySelector("img")?.naturalWidth).map((card) => card.textContent),
    );
  await expect(cards.first()).toBeVisible();
  await expect.poll(missing).toEqual([]);
  await page.getByRole("button", { name: /Ráp PC cho game mới/ }).hover();
  await expect(page.getByLabel("Video xem trước Ráp PC cho game mới")).toBeVisible();

  await page.locator(".ant-segmented").getByText("Series", { exact: true }).click();
  await expect(page.getByRole("button", { name: /Giải đáp thắc mắc Build PC/ })).toBeVisible();
  // The pictures load as they come near the screen.
  for (const card of await cards.all()) await card.scrollIntoViewIfNeeded();
  await expect.poll(missing).toEqual([]);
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

test("So sánh 2 sản phẩm has no card any more: Đại chiến VS took its place", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  await page.locator(".ant-segmented").getByText("Series", { exact: true }).click();
  await expect(page.getByRole("button", { name: /Săn sale build PC/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /So sánh 2 sản phẩm/ })).toHaveCount(0);
  await page.locator(".ant-segmented").getByText("Mẫu", { exact: true }).click();
  await expect(page.getByRole("button", { name: /Đại chiến VS/ })).toBeVisible();
});

test("the Mẫu tab opens on the two Mặt cắt templates, under Kể chuyện; the rest is under PC và game", async ({
  page,
}) => {
  await loginAsSeed(page);
  await page.goto("/template-videos");
  const names = (region: string) => page.getByRole("region", { name: region }).locator(".hub-card strong");
  await expect(names("Kể chuyện")).toHaveText(["Mặt cắt 2D – Tèo Tự Chế", "Mặt cắt 3D – Sa bàn"]);
  await expect(names("PC và game").first()).toHaveText("Huyền thoại phần cứng 3D");
  await expect(page.locator(".hub-card strong").first()).toHaveText("Mặt cắt 2D – Tèo Tự Chế");
});

// A series that a template took the place of: its card is gone, everything else of it is kept.
const REPLACED = [
  { code: "deal_tuan", series: "Deal tuần", template: "deal-tuan", name: "Deal tuần" },
  { code: "meo_30s", series: "Mẹo 30 giây", template: "meo-30s", name: "Mẹo 30 giây" },
  { code: "hang_re", series: "Hàng rẻ có dùng được không", template: "hang-re", name: "Hàng rẻ có dùng được không" },
  { code: "cau_hinh_game_moi", series: "Cấu hình cho game mới", template: "rap-pc", name: "Ráp PC cho game mới" },
  { code: "review", series: "Review đơn", template: "review-3d", name: "Review 3D" },
];

test("a series with a template has no card, and its old link opens the template", async ({ page }) => {
  await loginAsSeed(page);
  await page.goto("/template-videos?loc=series");
  const names = page.locator(".hub-card strong");
  await expect(names.filter({ hasText: "Giải đáp thắc mắc Build PC" })).toBeVisible();
  const shown = await names.allTextContents();
  for (const { series } of REPLACED) expect(shown).not.toContain(series);
  // Still in the api, so the schedule, MCP and the old videos have it.
  const kept = (await (await page.request.get("/api/series")).json()).series.map((row: { code: string }) => row.code);
  for (const { code } of REPLACED) expect(kept).toContain(code);

  const panel = page.getByRole("complementary", { name: "Mẫu đang chọn" });
  for (const { code, name } of REPLACED) {
    await page.goto(`/template-videos?mau=${code}`);
    await expect(panel.getByRole("heading", { name, exact: true, level: 4 })).toBeVisible();
    await expect(page.locator('.hub-card[aria-pressed="true"] strong')).toHaveText(name);
  }
});

test("the template's panel has the switch, the settings and the questions of the series it replaced", async ({
  page,
}) => {
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=deal-tuan");
  const tools = page.getByRole("region", { name: "Series và lịch tuần" });
  const activeOf = async (code: string) =>
    (await (await page.request.get("/api/series")).json()).series.find((row: { code: string }) => row.code === code)
      .active;
  const before = await activeOf("deal_tuan");
  await tools.getByRole("switch").click();
  await expect.poll(() => activeOf("deal_tuan")).toBe(!before);
  await tools.getByRole("switch").click();
  await expect.poll(() => activeOf("deal_tuan")).toBe(before);
  await tools.getByRole("button", { name: "Câu hỏi chờ" }).click();
  await expect(page.getByRole("dialog", { name: "Câu hỏi chờ: Deal tuần" })).toBeVisible();
  await page.keyboard.press("Escape");
  await tools.getByRole("button", { name: "Sửa cấu hình" }).click();
  const dialog = page.getByRole("dialog", { name: /Sửa series “Deal tuần”/ });
  await dialog.getByRole("textbox").first().fill("Anh em chốt món nào?");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(dialog).toBeHidden();
  await tools.getByRole("button", { name: "Sửa cấu hình" }).click();
  await expect(dialog.getByRole("textbox").first()).toHaveValue("Anh em chốt món nào?");

  for (const template of ["meo-30s", "hang-re", "rap-pc"]) {
    await page.goto(`/template-videos?mau=${template}`);
    await expect(tools.getByRole("switch")).toBeVisible();
    await expect(tools.getByRole("button", { name: "Sửa cấu hình" })).toBeVisible();
    await expect(tools.getByRole("button", { name: "Câu hỏi chờ" })).toHaveCount(0);
  }
  await page.goto("/template-videos?mau=review-3d");
  await expect(tools.getByRole("link", { name: "Mở màn Video" })).toHaveAttribute("href", "/videos");
  await page.goto("/template-videos?mau=mat-cat-2d");
  await expect(page.getByText("Lịch tuần của series")).toBeVisible();
  await expect(tools).toHaveCount(0);
});

for (const [screen, width] of [
  ["a wide screen", 1280],
  ["a phone", 390],
] as const) {
  test(`a name in the weekly schedule opens its template or series on ${screen}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await loginAsSeed(page);
    await page.goto("/template-videos");
    const week = page.locator(".ant-card").filter({ hasText: "Lịch tuần của series" });
    const panel = page.getByRole("complementary", { name: "Mẫu đang chọn" });
    for (const [link, heading, tab] of [
      ["Deal tuần", "Deal tuần", "Mẫu"],
      ["Giải đáp thắc mắc Build PC", "Giải đáp thắc mắc Build PC", "Series"],
      ["So sánh 2 sản phẩm", "Đại chiến VS", "Mẫu"],
      ["Tier list", "Tier list", "Mẫu"],
    ]) {
      await week.getByRole("link", { name: link, exact: true }).first().click();
      const title = panel.getByRole("heading", { name: heading, exact: true, level: 4 });
      await expect(title).toBeInViewport();
      await expect(page.locator(".ant-segmented-item-selected")).toHaveText(tab);
    }
    // Nothing sticks out sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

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

// A cut-out (PNG with alpha, a clear border round a red card) as Kho tư liệu holds it.
const CUTOUT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAMgAAABkCAYAAADDhn8LAAAAxElEQVR42u3TMQ0AIAxFwYIQZiTgf0ICM0bAAGMTljsBHX76IgAAAAAAAAAAAAAAAAAAAOCtZB+crR+z8svYK/Wnq0lBICAQEAgIBAQCAgGBgEBAIIBAQCAgEBAICAQEAgIBgYBAQCCAQEAgIBAQCAgEBAICAYGAQACBgEBAICAQEAgIBAQCAgGBgEAAgYBAQCAgEBAICAQEAgIBgQACAYGAQEAgIBAQCAgEBAICAYEAAgEAAAAAAAAAAAAAAAAAAADIcAGk4wR41b47ugAAAABJRU5ErkJggg==",
  "base64",
);

test("Huyền thoại 3D: product photos come from Kho tư liệu and a click on the front photo places an anchor", async ({
  page,
}) => {
  // docs/decisions/2026-12-20-huyen-thoai-3d-product-photos.md
  await loginAsSeed(page);
  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-huyen-thoai-3d/data/gtx1060.json", "utf8"));
  delete sample.hero_image;
  delete sample.spec_image;
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "huyen-thoai-3d", topic_id: knowledge.topics[0].id, script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: { file: { name: "gtx-cutout.png", mimeType: "image/png", buffer: CUTOUT }, folder: "" },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  const photos = page.locator("fieldset", { hasText: "Ảnh thật sản phẩm" });
  await photos.getByRole("button", { name: "Chọn từ Kho tư liệu" }).first().click();
  const library = page.getByRole("dialog", { name: "Kho tư liệu" });
  await library.getByRole("button", { name: "Dùng" }).first().click();
  await expect(photos.getByRole("img", { name: "Ảnh mở đầu" })).toBeVisible();

  // the front photo's button comes before the four scenes' own (scene_images)
  await photos.getByRole("button", { name: "Chọn từ Kho tư liệu" }).first().click();
  await library.getByRole("button", { name: "Dùng" }).first().click();
  const front = photos.getByRole("img", { name: "Ảnh mặt trước" });
  await expect(front).toBeVisible();
  const box = (await front.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.25);
  // a click lands within a pixel of where it was aimed: the anchor is the click's place in percent of the photo
  const near = async (name: string) => Number(await photos.getByRole("spinbutton", { name }).inputValue());
  expect(Math.abs((await near("Quạt trái ngang (%)")) - 50)).toBeLessThan(1);
  expect(Math.abs((await near("Quạt trái dọc (%)")) - 25)).toBeLessThan(1);

  // a photo in place of the 3D card in the "Giờ còn ai dùng" scene only; the other scenes keep the card
  const today = page.getByTestId("scene-photo-today");
  await today.getByRole("button", { name: "Chọn từ Kho tư liệu" }).click();
  await library.getByRole("button", { name: "Dùng" }).first().click();
  await expect(today.getByRole("img", { name: "Cảnh Giờ còn ai dùng" })).toBeVisible();
  await expect(page.getByTestId("scene-photo-launch").getByRole("img")).toHaveCount(0);

  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect
    .poll(async () => (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json)
    .toMatchObject({
      hero_image: expect.stringMatching(/^storage:/),
      spec_image: { anchors: { fan_l: [expect.any(Number), expect.any(Number)] } },
      scene_images: { today: expect.stringMatching(/^storage:/) },
    });
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  expect(Object.keys(saved.scene_images)).toEqual(["today"]);
});

test("Huyền thoại 3D: an episode's background music is picked from Thư viện nhạc and taken off again", async ({
  page,
}) => {
  // docs/decisions/2026-12-20-huyen-thoai-3d-episode-music.md
  await loginAsSeed(page);
  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-huyen-thoai-3d/data/gtx1060.json", "utf8"));
  delete sample.hero_image;
  delete sample.spec_image;
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "huyen-thoai-3d", topic_id: knowledge.topics[0].id, script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const song = path.join(os.tmpdir(), `e2e-ht3d-song-${process.pid}.mp3`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=330:duration=3", song]);
  const added = await page.request.post("/api/music", {
    multipart: {
      file: { name: "Nhạc tập GTX.mp3", mimeType: "audio/mpeg", buffer: readFileSync(song) },
      topics: "chung",
      mood: "piano",
    },
    headers,
  });
  expect(added.status()).toBeLessThan(300);

  await page.goto(`/template-videos/${tvId}`);
  await page.getByRole("button", { name: "Bản cuối" }).click();
  const music = page.getByTestId("ht3d-music");
  await expect(music.getByTestId("ht3d-music-name")).toHaveText("Không có nhạc nền (chỉ tiếng động)");
  await music.getByRole("button", { name: "Chọn từ Thư viện nhạc" }).click();
  const picker = page.getByRole("dialog", { name: "Chọn nhạc từ thư viện" });
  await picker
    .getByTestId("library-track")
    .filter({ hasText: "Nhạc tập GTX" })
    .getByRole("button", { name: "Dùng bài này" })
    .click();
  await expect(music.getByTestId("ht3d-music-name")).toHaveText("Nhạc tập GTX");
  await expect(music.locator("audio")).toHaveCount(1);
  expect((await (await page.request.get(`/api/template-videos/${tvId}`)).json()).music.name).toBe("Nhạc tập GTX");

  await music.getByRole("button", { name: "Bỏ nhạc" }).click();
  await expect(music.getByTestId("ht3d-music-name")).toHaveText("Không có nhạc nền (chỉ tiếng động)");
  expect((await (await page.request.get(`/api/template-videos/${tvId}`)).json()).music).toBeNull();
});

test("the maker deletes a video from the table and from its page, after a confirmation", async ({ page }) => {
  // docs/decisions/2026-12-23-delete-template-video.md
  await loginAsSeed(page);
  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const script = JSON.parse(readFileSync("../tools/video-mat-cat-2d/kich-ban-mau/vuon-ao-chuong.json", "utf8"));
  const ids: number[] = [];
  for (let i = 0; i < 2; i++) {
    const made = await page.request.post("/api/template-videos", {
      data: { topic_id: knowledge.topics[0].id, script_json: script },
      headers,
    });
    expect(made.status()).toBe(201);
    ids.push((await made.json()).id);
  }
  await page.goto("/template-videos?mau=mat-cat-2d");
  const bins = page.getByRole("button", { name: /^Xóa video / });
  await expect(bins).toHaveCount(2);
  await bins.first().click();
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  await expect(bins).toHaveCount(2);
  await bins.first().click();
  await page.getByRole("button", { name: "Xóa video", exact: true }).click();
  await expect(page.getByText("Đã xóa video")).toBeVisible();
  await expect(bins).toHaveCount(1);
  expect((await page.request.get(`/api/template-videos/${ids[1]}`)).status()).toBe(404);

  await page.goto(`/template-videos/${ids[0]}`);
  await page.getByRole("button", { name: /^Xóa video / }).click();
  await page.getByRole("button", { name: "Xóa video", exact: true }).click();
  await expect(page).toHaveURL(/\/template-videos$/);
  await expect(page.getByRole("link", { name: /Vườn|ao/i })).toHaveCount(0);
  expect((await page.request.get(`/api/template-videos/${ids[0]}`)).status()).toBe(404);
});

test("Đại chiến VS: built by code only, photos with their fans are picked, and round 1 of QC comes before the draft", async ({
  page,
}) => {
  // docs/decisions/2026-12-23-dai-chien-vs-template.md
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=dai-chien-vs");
  await expect(page.getByRole("button", { name: /Dựng bằng code/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Dựng bằng AI/ })).toHaveCount(0);

  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-dai-chien-vs/data/amd-vs-rtx.json", "utf8"));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  for (const source of sample.sources) if (source.what.startsWith("Giá")) source.checked = today;
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "dai-chien-vs", topic_id: knowledge.topics[0].id, build_mode: "code", script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: { file: { name: "card.png", mimeType: "image/png", buffer: CUTOUT }, folder: "" },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  const photos = page.getByTestId("dai-chien-photos");
  await photos.getByRole("button", { name: "Đổi ảnh mặt trước" }).first().click();
  await page.getByRole("dialog", { name: "Kho tư liệu" }).getByRole("button", { name: "Dùng" }).first().click();
  await expect(photos.getByLabel("Bán kính quạt 1 Phe A")).toHaveCount(0); // the old photo's fans are gone
  const box = (await photos.getByRole("img", { name: "Mặt trước Phe A" }).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 4);
  await expect(photos.getByLabel("Bán kính quạt 1 Phe A")).toHaveValue("130");
  await page.getByRole("button", { name: /Lượt 1, phe A/ }).click();
  await page.getByLabel("Số của phe A").first().fill("17");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  expect(saved.teams.a.front).toMatch(/^storage:/);
  expect(Math.abs(saved.teams.a.fans[0].x - 400)).toBeLessThan(5);
  expect(Math.abs(saved.teams.a.fans[0].y - 200)).toBeLessThan(5);
  expect(saved.turns[0].bars[0]).toMatchObject({ label: "VRAM", a: 17, b: 16 });
  expect(Object.keys(saved.turns[0].bars[0])).not.toContain("figure_a");

  await page.getByRole("button", { name: "Xem trước" }).click();
  await expect(page.getByTestId("qc-round-1")).toContainText("Dựng ảnh tĩnh xong thì xác nhận ở đây.");
  await page.getByRole("button", { name: "Bản nháp" }).click();
  await page.getByRole("button", { name: "Dựng bản nháp" }).click();
  await expect(page.getByText(/xác nhận QC vòng 1/)).toBeVisible();
});

test("Review 3D: a photo and a point on it are picked for a scene, and the data is saved", async ({ page }) => {
  // docs/decisions/2026-12-24-review-3d-template.md
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=review-3d");
  await expect(page.getByRole("button", { name: /Dựng bằng code/ })).toHaveAttribute("aria-pressed", "true");

  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-review-3d/data/aula-f75.json", "utf8"));
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "review-3d", topic_id: knowledge.topics[0].id, build_mode: "code", script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: { file: { name: "phim.png", mimeType: "image/png", buffer: CUTOUT }, folder: "" },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  await page.getByRole("button", { name: /Ý 2/ }).first().click();
  const photos = page.getByTestId("photos-parts[1].shots");
  await photos.getByRole("button", { name: "Đổi ảnh 1" }).click();
  await page.getByRole("dialog", { name: "Kho tư liệu" }).getByRole("button", { name: "Dùng" }).first().click();
  const picture = photos.getByRole("img", { name: "Ảnh ý 2 1" });
  await expect(picture).toHaveAttribute("src", /storage/);
  const box = (await picture.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 4);
  await photos.getByLabel("Chữ của điểm 1").fill("Cổng Type-C");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  const shot = saved.parts[1].shots[0];
  expect(shot.photo).toMatch(/^storage:/);
  expect(shot.points[0]).toMatchObject({ style: "label", text: "Cổng Type-C" });
  expect(Math.abs(shot.points[0].x - 50)).toBeLessThan(2);
  expect(Math.abs(shot.points[0].y - 25)).toBeLessThan(2);
});

test("Deal tuần: a photo is picked for a product, an old price is refused, and the saved data keeps both", async ({
  page,
}) => {
  // docs/decisions/2026-12-24-deal-tuan-template.md
  await loginAsSeed(page);
  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-deal-tuan/data/deal-tuan-01.json", "utf8"));
  const day = (shift: number) =>
    new Date(Date.now() + shift * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  sample.valid_until = day(3);
  for (const item of sample.items) item.checked = day(0);
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "deal-tuan", topic_id: knowledge.topics[0].id, build_mode: "code", script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: { file: { name: "psu.png", mimeType: "image/png", buffer: CUTOUT }, folder: "" },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  const photos = page.getByTestId("deal-tuan-photos");
  await photos.getByRole("button", { name: "Đổi ảnh" }).first().click();
  await page.getByRole("dialog", { name: "Kho tư liệu" }).getByRole("button", { name: "Dùng" }).first().click();
  await expect(photos.getByRole("img", { name: "Ảnh Món 1" })).toHaveAttribute("src", /storage/);
  const checked = page.getByLabel(/^Ngày kiểm giá/).first();
  await checked.fill(day(-3));
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText(/phải kiểm lại hôm nay hoặc hôm qua/).first()).toBeVisible();
  await checked.fill(day(-1));
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  expect(saved.items[0].image).toMatch(/^storage:/);
  expect(saved.items[0].checked).toBe(day(-1));
});

test("Hàng rẻ: a point gets its own photo, a video without a weak point is refused, and the saved data keeps both", async ({
  page,
}) => {
  // docs/decisions/2026-12-24-hang-re-template.md
  await loginAsSeed(page);
  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-hang-re/data/hang-re-01.json", "utf8"));
  sample.product.checked = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  for (const check of sample.checks) check.verdict = "pass";
  sample.no_fail_reason = "Lý do tạm";
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "hang-re", topic_id: knowledge.topics[0].id, build_mode: "code", script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: { file: { name: "cooler.png", mimeType: "image/png", buffer: CUTOUT }, folder: "" },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  const photos = page.getByTestId("hang-re-photos");
  await photos.getByRole("button", { name: "Đổi ảnh" }).nth(1).click();
  await page.getByRole("dialog", { name: "Kho tư liệu" }).getByRole("button", { name: "Dùng" }).first().click();
  await expect(photos.getByRole("img", { name: "Ảnh Mục 1" })).toHaveAttribute("src", /storage/);
  await photos.getByRole("button", { name: "Bỏ ảnh" }).nth(1).click();
  await expect(photos.getByText("Dùng ảnh chính")).toHaveCount(2); // point 2 now, and point 3 from the start
  // The main photo's fan is marked again by its hub and six points on the sample's own ring.
  const ring = sample.product.fan;
  await photos.getByRole("button", { name: "Bỏ quạt" }).first().click();
  await photos.getByRole("button", { name: "Đặt quạt" }).first().click();
  const picker = page.getByTestId("fan-picker");
  await expect(picker).toBeVisible();
  const box = await picker.evaluate((e) => ({ width: e.clientWidth, height: e.clientHeight }));
  const press = (x: number, y: number) =>
    picker.click({ position: { x: (x / 100) * box.width, y: (y / 100) * box.height } });
  await press(ring.hub_x, ring.hub_y);
  const tilt = (ring.tilt * Math.PI) / 180;
  for (const turn of [0, 1, 2, 3, 4, 5]) {
    const [along, across] = [ring.w * 7 * Math.cos(turn), ring.h * 5 * Math.sin(turn)]; // of a 1400 × 1000 photo
    await press(
      ring.x + (along * Math.cos(tilt) - across * Math.sin(tilt)) / 14,
      ring.y + (along * Math.sin(tilt) + across * Math.cos(tilt)) / 10,
    );
  }
  await page
    .getByRole("dialog", { name: /Đặt quạt quay/ })
    .getByRole("button", { name: "Dùng" })
    .click();
  await expect(photos.getByRole("button", { name: "Sửa quạt" }).first()).toBeVisible();
  const reason = page.getByLabel(/^Vì sao không có điểm trừ/);
  await reason.fill("");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText(/Chưa có mục nào không đạt/).first()).toBeVisible();
  await reason.fill("Đã kiểm đủ các điểm hay lỗi");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  expect(saved.checks[0].image).toMatch(/^storage:/);
  expect(saved.checks[1].image).toBeUndefined();
  expect(saved.checks[1].fan).toBeUndefined();
  for (const key of ["x", "y", "hub_x", "hub_y"]) expect(Math.abs(saved.product.fan[key] - ring[key])).toBeLessThan(1);
  const turned = Math.abs(Math.sin(((saved.product.fan.tilt - ring.tilt) * Math.PI) / 180)) > 0.7; // the axes may swap
  const [wide, tall] = [saved.product.fan.w * 14, saved.product.fan.h * 10];
  expect(Math.abs((turned ? tall : wide) - ring.w * 14)).toBeLessThan(20);
  expect(Math.abs((turned ? wide : tall) - ring.h * 10)).toBeLessThan(20);
  expect(saved.no_fail_reason).toBe("Đã kiểm đủ các điểm hay lỗi");
});

test("Mẹo 30 giây: the form opens with the template's voice, and the photo scene asks for a main photo", async ({
  page,
}) => {
  // docs/decisions/2026-12-25-meo-30s-template.md
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=meo-30s");
  await expect(page.getByText(/vieneu:hai-dang · 1\.25x · nhạc Nhạc GG Setup/)).toBeVisible();

  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-meo-30s/data/meo-01.json", "utf8"));
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "meo-30s", topic_id: knowledge.topics[0].id, build_mode: "code", script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: { file: { name: "monitor.png", mimeType: "image/png", buffer: CUTOUT }, folder: "" },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  await page.getByText("Main 3D, hai thanh RAM đổi khe").click();
  await page.getByTitle("Ảnh sản phẩm xoay (chọn từ Kho tư liệu)").click();
  const photos = page.getByTestId("meo-30s-photos");
  await expect(photos.getByText("Dùng ảnh chính")).toHaveCount(4); // two causes, two fixes
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText(/Chọn ảnh sản phẩm chính/).first()).toBeVisible();
  await photos.getByRole("button", { name: "Chọn từ Kho tư liệu" }).first().click();
  await page.getByRole("dialog", { name: "Kho tư liệu" }).getByRole("button", { name: "Dùng" }).first().click();
  await expect(photos.getByRole("img", { name: "Ảnh Ảnh chính" })).toHaveAttribute("src", /storage/);
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  expect(saved.stage).toBe("anh");
  expect(saved.image).toMatch(/^storage:/);
});

test("Cấu hình bẩn: the form opens with the laughing voice, and a part gets its own photo", async ({ page }) => {
  // docs/decisions/2026-12-25-cau-hinh-ban-template.md
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=cau-hinh-ban");
  await expect(page.getByText(/vieneu:adam-2 · 1\.35x/)).toBeVisible();

  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-cau-hinh-ban/data/pc-2-trieu.json", "utf8"));
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "cau-hinh-ban", topic_id: knowledge.topics[0].id, build_mode: "code", script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: { file: { name: "case.png", mimeType: "image/png", buffer: CUTOUT }, folder: "" },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  const photos = page.getByTestId("cau-hinh-ban-photos");
  await expect(photos.getByText("Dùng hình 3D")).toHaveCount(sample.parts.length);
  await photos.getByRole("button", { name: "Chọn từ Kho tư liệu" }).first().click();
  await page.getByRole("dialog", { name: "Kho tư liệu" }).getByRole("button", { name: "Dùng" }).first().click();
  await expect(photos.getByRole("img", { name: "Ảnh 1. Main" })).toHaveAttribute("src", /storage/);
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  expect(saved.parts[0].image).toMatch(/^storage:/);
});

test("Tin game: a story gets a photo, its graphic changes kind, a story without a link is refused, and the saved data keeps it", async ({
  page,
}) => {
  // docs/decisions/2026-12-25-tin-game-template.md
  await loginAsSeed(page);
  const headers = { Origin: new URL(page.url()).origin };
  const knowledge = await (await page.request.get("/api/knowledge")).json();
  const sample = JSON.parse(readFileSync("../tools/video-tin-game/data/tin-game-01.json", "utf8"));
  const made = await page.request.post("/api/template-videos", {
    data: { template_key: "tin-game", topic_id: knowledge.topics[0].id, build_mode: "code", script_json: sample },
    headers,
  });
  expect(made.status()).toBe(201);
  const tvId = (await made.json()).id;
  const upload = await page.request.post("/api/media", {
    multipart: {
      file: {
        name: "news.webp",
        mimeType: "image/webp",
        buffer: readFileSync("../tools/video-tin-game/data/rgb.webp"),
      },
      folder: "",
    },
    headers,
  });
  expect(upload.status()).toBe(201);

  await page.goto(`/template-videos/${tvId}`);
  const photos = page.getByTestId("tin-game-photos");
  await photos.getByRole("button", { name: "Chọn từ Kho tư liệu" }).click(); // story 4 has no second photo
  await page.getByRole("dialog", { name: "Kho tư liệu" }).getByRole("button", { name: "Dùng" }).first().click();
  await expect(photos.getByRole("img", { name: "Ảnh Tin 4, ảnh 2" })).toHaveAttribute("src", /storage/);
  const second = page.getByTestId("tin-game-story-2");
  await expect(second.getByLabel("Con số")).toHaveValue("67");
  await second.getByText("Con số lớn").click();
  await page.getByTitle("Câu chốt").last().click();
  await expect(second.getByLabel("Con số")).toHaveCount(0);
  await second.getByLabel("Chữ", { exact: true }).fill("Đồ miễn phí cho mọi người chơi");
  const link = second.getByLabel("Link https://");
  await link.fill("http://example.com");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText(/Tin 2: link nguồn phải bắt đầu bằng https/).first()).toBeVisible();
  await link.fill("https://example.com/tin");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
  const saved = (await (await page.request.get(`/api/template-videos/${tvId}`)).json()).script_json;
  expect(saved.stories[3].image2).toMatch(/^storage:/);
  expect(saved.stories[1].graphic).toEqual({ kind: "note", at: 1, text: "Đồ miễn phí cho mọi người chơi" });
});

test("Mặt cắt 3D: a subject is picked instead of an idea, and a sentence keeps the words its scene waits for", async ({
  page,
}) => {
  // docs/decisions/2026-12-27-mat-cat-3d-template.md
  await loginAsSeed(page);
  await page.goto("/template-videos?mau=mat-cat-3d");
  await expect(page.getByText("Khi mối làm tổ dưới nền nhà bạn")).toBeVisible();
  await expect(page.getByLabel("Ý tưởng")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Dựng bằng AI/ })).toHaveCount(0);

  const knowledge = await (await page.request.get("/api/knowledge")).json();
  await page.getByText("Tùy chọn thêm").click();
  await page.getByLabel("Nhóm chủ đề").click();
  await page.getByTitle(knowledge.topics[0].name, { exact: true }).last().click();
  await page.getByRole("button", { name: /Tạo video$/ }).click();
  await expect(page).toHaveURL(/\/template-videos\/\d+$/);

  await page.getByText("Kịch bản", { exact: true }).first().click();
  const first = page.locator("#sentence-1 textarea").first();
  await expect(first).toHaveValue(/lấy chổi quét một phát/);
  await expect(page.locator("#sentence-14")).toBeVisible();
  await expect(page.getByText("Động tác của Tèo")).toHaveCount(0);

  await first.fill("Bạn thấy một đường đất nhỏ bò trên chân tường, tưởng thế là sạch.");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText(/Chưa lưu được kịch bản: .*Câu 1: thiếu từ “quét”/)).toBeVisible();
  await first.fill("Bạn thấy đường đất bò trên tường, quét một phát, tưởng thế là sạch.");
  await page.getByLabel("Tên kênh").fill("@Inside3D");
  await page.getByRole("button", { name: "Lưu kịch bản" }).click();
  await expect(page.getByText("Đã lưu kịch bản")).toBeVisible();
});
