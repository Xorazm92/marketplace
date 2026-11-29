import { createHash } from "crypto";
import { expect, test } from "@playwright/test";

// create-next-app andozasidagi favicon (Vercel uchburchagi) — prodda brauzer yorligʻida shu chiqib turardi.
const TEMPLATE_FAVICON_MD5 = "c30c7d42707a47a3f4591831641e50dc";

test("brend: favicon, ikonkalar va ulashish rasmi INBOLAniki", async ({ page, request }) => {
  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect(createHash("md5").update(await favicon.body()).digest("hex")).not.toBe(TEMPLATE_FAVICON_MD5);

  await page.goto("/");
  const head = page.locator("head");
  // SVG ikonka (zamonaviy brauzerlar), Apple ikonkasi (iPhone bosh ekrani).
  const icon = await head.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
  expect((await request.get(icon!)).headers()["content-type"]).toContain("image/svg+xml");
  const apple = await head.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect((await request.get(apple!)).headers()["content-type"]).toContain("image/png");

  // Telegram/Instagram/Facebook'da havola ulashilganda chiqadigan rasm va matn.
  const og = await head.locator('meta[property="og:image"]').first().getAttribute("content");
  expect(og).toMatch(/^https?:\/\/.+\/opengraph-image/);
  const ogImage = await request.get(new URL(og!).pathname + new URL(og!).search);
  expect(ogImage.status()).toBe(200);
  expect(ogImage.headers()["content-type"]).toContain("image/png");
  await expect(head.locator('meta[property="og:image:alt"]').first()).toHaveAttribute("content", /INBOLA/);
  await expect(head.locator('meta[property="og:locale"]')).toHaveAttribute("content", "uz_UZ");
  await expect(head.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#ffc93c");

  // Mahsulot havolasi ulashilganda mahsulotning oʻz rasmi chiqadi (boʻlsa).
  await page.goto("/p/demo-1");
  const productOg = await page.locator('head meta[property="og:image"]').first().getAttribute("content");
  expect(productOg).toMatch(/^https?:\/\//);
  await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute("content", /Yogʻoch kubiklar/);
});
