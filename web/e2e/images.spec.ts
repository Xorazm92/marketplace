import { expect, test, type Page } from "@playwright/test";
import { API, bearer, signInAdmin } from "./helpers";

// Oddiy telefon: 390 px ekran, 3x zichlik.
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });

// Haqiqiy fotoga oʻxshash ogʻir rasm: repoga fayl qoʻshmaslik uchun brauzerning oʻzida chiziladi.
async function photo(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 1600 });
    const ctx = canvas.getContext("2d")!;
    for (let i = 0; i < 20_000; i++) {
      ctx.fillStyle = `hsl(${(i * 47) % 360} 60% ${30 + (i % 50)}%)`;
      ctx.fillRect((i * 131) % 1280, (i * 197) % 1600, 24, 24);
    }
    return canvas.toDataURL("image/jpeg", 0.9);
  });
  return Buffer.from(url.split(",")[1], "base64");
}

test("rasm joyiga yarasha kichraytirib yuboriladi: telefonda katalog toʻliq hajmli fotolarni kutmaydi", async ({ page, request }) => {
  const admin = bearer(await signInAdmin(page, request));
  const original = await photo(page);
  const title = `Rasm sinovi ${Date.now()}`;
  const created = await request.post(`${API}/admin/products`, { headers: admin, data: { title, description: "Katta rasmli mahsulot", price: 10000 } });
  expect(created.status(), await created.text()).toBe(201);
  const { id, slug } = await created.json();
  const uploaded = await request.post(`${API}/admin/products/${id}/images`, { headers: admin, multipart: { images: { name: "foto.jpg", mimeType: "image/jpeg", buffer: original } } });
  expect(uploaded.status(), await uploaded.text()).toBeLessThan(300);
  const [image] = (await (await request.get(`${API}/admin/products/${id}`, { headers: admin })).json()).images as Array<{ id: number; url: string }>;
  const file = image.url.split("/").pop()!;
  const loaded = (path: string) => Promise.all([page.waitForResponse((res) => res.request().resourceType() === "image" && res.url().includes(file)), page.goto(path)]).then(([res]) => res);

  try {
    const card = await loaded(`/catalog?q=${encodeURIComponent(title)}`);
    expect(card.status()).toBe(200);
    expect(card.headers()["content-type"]).toBe("image/webp");
    expect((await card.body()).length).toBeLessThan(original.length / 5);
    // Fayl nomi UUID, mazmuni oʻzgarmaydi — qayta kirganda brauzer uni soʻramaydi.
    expect(card.headers()["cache-control"]).toContain("max-age=31536000");

    const main = await loaded(`/p/${slug}`);
    expect(main.headers()["content-type"]).toBe("image/webp");
    expect((await main.body()).length).toBeLessThan(original.length);

    // Toʻliq ekranda xaridor mayda detalni koʻradi: u yerda asl rasm.
    await page.getByRole("button", { name: "1-rasmni kattalashtirish" }).click();
    await expect.poll(() => page.getByRole("dialog").getByRole("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1280);
  } finally {
    await request.delete(`${API}/admin/products/${id}/images/${image.id}`, { headers: admin });
    await request.delete(`${API}/admin/products/${id}`, { headers: admin });
  }
});
