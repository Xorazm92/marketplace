import { expect, test } from "@playwright/test";
import { ageLabel } from "../lib/format";
import { API, bearer, signInAdmin, signInUser } from "./helpers";

// 1×1 PNG: galereya uchun rasm mazmuni emas, soni muhim.
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("yosh yozuvi: oylar yaxlitlanib yoʻqolmaydi, bir xil birlik takrorlanmaydi", () => {
  expect(ageLabel(null, null)).toBeNull();
  expect(ageLabel(0, null)).toBeNull();
  // Ilgari 18 oy "1 yosh" boʻlib chiqardi: kiyim oʻlchami notoʻgʻri tushunilardi.
  expect(ageLabel(3, 18)).toBe("3–18 oy");
  expect(ageLabel(9, 30)).toBe("9 oy – 2,5 yosh");
  expect(ageLabel(0, 36)).toBe("3 yoshgacha");
  expect(ageLabel(24, 60)).toBe("2–5 yosh");
  expect(ageLabel(36, null)).toBe("3 yoshdan");
});

test("boʻsh boʻlim xaridorga koʻrsatilmaydi (menyu, bosh sahifa, katalog)", async ({ page }) => {
  // Demo katalogda "Sport va faol oʻyin" boʻlimida mahsulot yoʻq.
  for (const path of ["/", "/catalog"]) {
    await page.goto(path);
    for (const name of ["Asosiy menyu", "Boʻlimlar"]) {
      const nav = page.getByRole("navigation", { name, exact: true });
      await expect(nav.getByRole("link", { name: "Kitoblar" })).toBeVisible();
      await expect(nav.getByRole("link", { name: /Sport/ })).toHaveCount(0);
    }
  }
});

test("katalog: tartib darhol qoʻllanadi, filtrlar alohida olib tashlanadi, topilmasa ommaboplar chiqadi", async ({ page }) => {
  await page.goto("/catalog?age_months=48&max_price=100000");
  await page.getByLabel("Tartib").selectOption("price_asc");
  await expect(page).toHaveURL(/sort=price_asc/);
  await expect(page).toHaveURL(/age_months=48/);
  await expect(page.locator("main h3").first()).toHaveText("Plastilin 12 rang");

  await page.getByRole("link", { name: "Filtrni olib tashlash: 3–5 yosh" }).click();
  await expect(page).not.toHaveURL(/age_months/);
  await expect(page).toHaveURL(/max_price=100000/);
  await expect(page).toHaveURL(/sort=price_asc/);

  await page.goto("/catalog?q=bunday-narsa-yoq");
  await expect(page.getByText("0 ta mahsulot")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ommabop mahsulotlar" })).toBeVisible();
});

test("mahsulot sahifasi: yetkazish shartlari serverdan; galereya suriladi va toʻliq ekranda ochiladi", async ({ page, request }) => {
  const admin = bearer(await signInAdmin(page, request));
  // Oʻz mahsuloti: demo mahsulotlarni boshqa testlar ochgan va sahifa ularni 30 s keshdan (rasmsiz) berardi.
  const created = await request.post(`${API}/admin/products`, { headers: admin, data: { title: "Galereya sinovi", description: "Ikki rasmli mahsulot", price: 10000 } });
  expect(created.status(), await created.text()).toBe(201);
  const { id, slug } = await created.json();
  const images = async () => (await (await request.get(`${API}/admin/products/${id}`, { headers: admin })).json()).images as Array<{ id: number }>;
  for (const name of ["a.png", "b.png"]) {
    const res = await request.post(`${API}/admin/products/${id}/images`, { headers: admin, multipart: { images: { name, mimeType: "image/png", buffer: PIXEL } } });
    expect(res.status(), await res.text()).toBeLessThan(300);
  }
  try {
    await page.goto(`/p/${slug}`);
    await expect(page.getByRole("main").getByText("Yetkazish 20 000 soʻm")).toBeVisible();
    await expect(page.getByText("1 / 2")).toBeVisible();
    await page.getByRole("button", { name: "Keyingi rasm" }).click();
    await expect(page.getByText("2 / 2")).toBeVisible();
    await expect(page.getByRole("button", { name: "2-rasm", exact: true })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "2-rasmni kattalashtirish" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("img")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  } finally {
    // Fayllar ham diskdan oʻchadi (ProductsService.removeImage).
    for (const image of await images()) await request.delete(`${API}/admin/products/${id}/images/${image.id}`, { headers: admin });
    await request.delete(`${API}/admin/products/${id}`, { headers: admin });
  }
});

test("telefon: pastki menyu; mahsulot sahifasida pastga tushilganda savat tugmasi qoladi", async ({ page, request }) => {
  await signInUser(page, request, "+998951110021", "Telefonchi");
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: "Pastki menyu" });
  await tabs.getByRole("link", { name: "Buyurtmalar" }).click();
  await expect(page.getByRole("heading", { name: "Buyurtmalarim" })).toBeVisible();

  await page.goto("/p/demo-6");
  await expect(tabs).toHaveCount(0);
  const add = page.getByRole("button", { name: "Savatga qoʻshish" });
  await expect(add).toHaveCount(1);
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  await expect(add).toHaveCount(2);
  await add.last().click();
  await expect(page.getByRole("link", { name: "Savatga oʻtish" }).last()).toBeInViewport();
  await expect(page.getByRole("link", { name: "Savat (1 ta mahsulot)" })).toBeVisible();
});
