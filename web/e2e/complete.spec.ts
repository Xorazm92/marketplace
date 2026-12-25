import { expect, test } from "@playwright/test";
import { pageWindow } from "../components/pagination";
import { answerConfirm, API, bearer, signInAdmin, signInUser } from "./helpers";

test("sahifalash: koʻp sahifada tugmalar qisqaradi, joriy sahifa atrofi qoladi", () => {
  expect(pageWindow(1, 1)).toEqual([1]);
  expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
  expect(pageWindow(1, 131)).toEqual([1, 2, null, 131]);
  expect(pageWindow(60, 131)).toEqual([1, null, 59, 60, 61, null, 131]);
  expect(pageWindow(131, 131)).toEqual([1, null, 130, 131]);
});

test("katalog: manzildagi yaroqsiz qiymatlar sahifani buzmaydi", async ({ page }) => {
  // Ilgari API 400 qaytarib, katalog oʻrniga "Sahifa yuklanmadi" chiqardi.
  for (const query of ["page=abc", "page=0", "sort=drop", "min_price=-5", "age_months=99999999999", `q=${"a".repeat(150)}`]) {
    const res = await page.goto(`/catalog?${query}`);
    expect(res?.status(), query).toBe(200);
    await expect(page.getByText(/\d+ ta mahsulot/), query).toBeVisible();
  }
});

test("maʼlumot sahifalari: narx serverdan; raqam berilmagan boʻlsa soxta telefon va Aloqa chiqmaydi", async ({ page, request }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer).not.toContainText("+998");
  await expect(footer.getByRole("link", { name: "Aloqa" })).toHaveCount(0);
  await footer.getByRole("link", { name: "Yetkazish va toʻlov" }).click();
  await expect(page.getByText("Yetkazish — 20 000 soʻm.")).toBeVisible();
  await expect(page.getByText(/^Naqd — /)).toBeVisible();
  await footer.getByRole("link", { name: "Maxfiylik" }).click();
  await expect(page.getByRole("heading", { name: "Maxfiylik", level: 1 })).toBeVisible();
  expect((await page.goto("/contacts"))?.status()).toBe(404);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain("/p/demo-1</loc>");
  // Ochilmaydigan sahifa qidiruv tizimiga berilmaydi.
  expect(xml).not.toContain("/contacts");
  expect(await (await request.get("/robots.txt")).text()).toContain("/sitemap.xml");
});

test("kirish: kod kelmasa bir daqiqadan keyin qayta yuboriladi", async ({ page }) => {
  let sent = 0;
  await page.route("**/api/v1/auth/otp/send", (route) => {
    sent++;
    return route.fulfill({ json: {} });
  });
  await page.clock.install();
  await page.goto("/login");
  await page.getByLabel("Telefon raqam").fill("+998900001122");
  await page.getByRole("button", { name: "Kod olish" }).click();
  await expect(page.getByRole("button", { name: /Kod kelmadimi/ })).toBeDisabled();
  await page.clock.runFor(61_000);
  await page.getByRole("button", { name: "Kodni qayta yuborish" }).click();
  await expect(page.getByRole("button", { name: /Kod kelmadimi/ })).toBeVisible();
  expect(sent).toBe(2);
});

test("admin: brend, boʻlim va hudud boshqariladi", async ({ page, request }) => {
  await signInAdmin(page, request);

  await page.goto("/admin/brands");
  await page.getByLabel("Brend nomi").fill("Bella");
  await page.getByRole("button", { name: "Qoʻshish" }).click();
  await page.getByRole("row", { name: /Bella/ }).getByRole("button", { name: "Tahrirlash" }).click();
  await page.getByLabel("Brend nomi").fill("Bella Kids");
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByRole("cell", { name: "Bella Kids" })).toBeVisible();
  await page.goto("/admin/products/new");
  await expect(page.getByLabel("Brend").locator("option", { hasText: "Bella Kids" })).toHaveCount(1);
  await page.goto("/admin/brands");
  await page.getByRole("row", { name: /Bella Kids/ }).getByRole("button", { name: "Oʻchirish" }).click();
  await answerConfirm(page, "Oʻchirish", "Bella Kids");
  await expect(page.getByText("Hali brend yoʻq")).toBeVisible();

  await page.goto("/admin/categories");
  await page.getByLabel("Nomi").fill("Beshiklar");
  await page.getByRole("button", { name: "Qoʻshish" }).click();
  const row = page.getByRole("row", { name: /Beshiklar/ });
  await row.getByRole("button", { name: "Yashirish" }).click();
  await answerConfirm(page, "Yashirish");
  await expect(row).toContainText("Yashirilgan");
  await row.getByRole("button", { name: "Tahrirlash" }).click();
  await page.getByLabel("Nomi").fill("Beshiklar va karavotlar");
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(row).toContainText("karavotlar");
  await row.getByRole("button", { name: "Koʻrsatish" }).click();
  await expect(row).toContainText("Koʻrinadi");
  const open = await (await request.get(`${API}/category`)).json();
  expect(open.find((c: { slug: string }) => c.slug === "beshiklar")?.name).toBe("Beshiklar va karavotlar");
  // Boshqa testlar boshlangʻich boʻlimlar bilan ishlaydi.
  await row.getByRole("button", { name: "Yashirish" }).click();
  await answerConfirm(page, "Yashirish");
  await expect(row).toContainText("Yashirilgan");

  await page.goto("/admin/regions");
  const input = page.getByLabel("Jizzax viloyati: yangi tuman");
  await input.fill("Zomin");
  await input.press("Enter");
  await page.getByRole("button", { name: "Zomin tumanini oʻchirish" }).click();
  await answerConfirm(page, "Oʻchirish", "Zomin");
  await expect(page.getByRole("button", { name: "Zomin tumanini oʻchirish" })).toHaveCount(0);

  await page.goto("/admin/products");
  await expect(page.getByRole("row", { name: /Plastilin/ })).toContainText("Ijodkorlik");
});

test("xaridor: manzilni tahrirlaydi va asosiy qiladi; oʻz sharhini oʻzgartiradi; admin sharhni oʻchiradi", async ({ page, request }) => {
  const customer = bearer(await signInUser(page, request, "+998941110077", "Malika"));
  const regions = (await (await request.get(`${API}/region`)).json()) as Array<{ id: number; name: string }>;
  const tashkent = regions.find((r) => r.name === "Toshkent shahri")!;
  const ids: number[] = [];
  for (const address of ["Birinchi koʻcha 1", "Ikkinchi koʻcha 2"]) {
    ids.push((await (await request.post(`${API}/addresses`, { headers: customer, data: { name: "Uy", region_id: tashkent.id, address } })).json()).id);
  }
  await page.goto("/profile");
  await page.getByRole("button", { name: "Asosiy qilish" }).click();
  await expect(page.getByText("Asosiy manzil")).toHaveCount(1);
  await page.getByRole("button", { name: "Tahrirlash" }).first().click();
  await expect(page.getByLabel("Viloyat")).toHaveValue(String(tashkent.id));
  await page.getByLabel("Viloyat").selectOption({ label: "Xorazm viloyati" });
  await page.getByLabel("Manzil", { exact: true }).fill("Urganch, Al-Xorazmiy 5");
  await page.getByRole("button", { name: "Manzilni saqlash" }).click();
  await expect(page.getByText("Xorazm viloyati, Urganch, Al-Xorazmiy 5")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Xorazm viloyati, Urganch, Al-Xorazmiy 5")).toBeVisible();
  await expect(page.getByText("Asosiy manzil")).toHaveCount(1);

  // Yetkazilgan buyurtma → sharh.
  const product = await (await request.get(`${API}/products/demo-6`)).json();
  const created = await request.post(`${API}/orders`, { headers: customer, data: { items: [{ product_id: product.id, quantity: 1 }], address_id: ids[0], payment_method: "CASH" } });
  expect(created.status(), await created.text()).toBe(201);
  const order = await created.json();
  const admin = await signInAdmin(page, request);
  for (const status of ["CONFIRMED", "SHIPPED", "DELIVERED"]) {
    expect((await request.patch(`${API}/admin/orders/${order.id}/status`, { headers: bearer(admin), data: { status } })).status()).toBe(200);
  }
  await page.goto("/p/demo-6");
  await page.getByRole("button", { name: "Sharh yozish" }).click();
  await page.getByLabel("Fikringiz").fill("Yaxshi");
  await page.getByRole("button", { name: "Sharhni yuborish" }).click();
  await expect(page.getByText("Yaxshi", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sharhimni tahrirlash" }).click();
  await expect(page.getByLabel("Fikringiz")).toHaveValue("Yaxshi");
  await page.getByRole("button", { name: "2 yulduz" }).click();
  await page.getByLabel("Fikringiz").fill("Tez qurib qoldi");
  await page.getByRole("button", { name: "Saqlash" }).click();
  // Matn ochiq formada ham bor: saqlangani forma yopilganidan bilinadi.
  await expect(page.getByLabel("Fikringiz")).toHaveCount(0);
  await expect(page.getByText("Tez qurib qoldi")).toBeVisible();
  const stats = async () => (await request.get(`${API}/reviews/product/${product.id}/stats`)).json();
  expect(await stats()).toEqual(expect.objectContaining({ count: 1, average: 2 }));

  await page.goto("/admin/reviews");
  await page.getByRole("row", { name: /Tez qurib qoldi/ }).getByRole("button", { name: "Oʻchirish" }).click();
  await answerConfirm(page, "Oʻchirish");
  await expect(page.getByText("Tez qurib qoldi")).toHaveCount(0);
  expect((await stats()).count).toBe(0);
});
