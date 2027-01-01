import { expect, test, type APIRequestContext } from "@playwright/test";
import { answerConfirm, API, adminToken, bearer, signInAdmin, signInUser } from "./helpers";

// Har test oʻz mahsuloti bilan ishlaydi va uni oxirida oʻchiradi: demo katalogga boshqa testlar tayanadi.
async function withProduct(request: APIRequestContext, data: { title: string; stock: number; max_order_quantity?: number }, run: (product: { id: number; slug: string }, admin: Record<string, string>) => Promise<void>) {
  const admin = bearer(await adminToken(request));
  const { stock, ...product } = data;
  const created = await request.post(`${API}/admin/products`, { headers: admin, data: { ...product, description: "Sinov mahsuloti", price: 10_000 } });
  expect(created.status(), await created.text()).toBe(201);
  const { id, slug } = await created.json();
  try {
    expect((await request.put(`${API}/admin/products/${id}/stock`, { headers: admin, data: { stock_quantity: stock, expected_quantity: 0 } })).status()).toBe(200);
    await run({ id, slug }, admin);
  } finally {
    await request.delete(`${API}/admin/products/${id}`, { headers: admin });
  }
}
const addToCart = async (request: APIRequestContext, customer: Record<string, string>, product_id: number, quantity = 1) =>
  expect((await request.post(`${API}/cart/add`, { headers: customer, data: { product_id, quantity } })).status()).toBe(201);
const addAddress = async (request: APIRequestContext, customer: Record<string, string>, address: string): Promise<number> => {
  const [region] = await (await request.get(`${API}/region`)).json();
  return (await (await request.post(`${API}/addresses`, { headers: customer, data: { name: "Uy", region_id: region.id, address } })).json()).id;
};

test("tasdiqlash oynasi: «Ortga», Esc va fon — yoʻq; brauzer oʻz oynasini koʻrsatmasa ham ishlaydi", async ({ page, request }) => {
  const customer = bearer(await signInUser(page, request, "+998961110001", "Tasdiq"));
  await addAddress(request, customer, "Navoiy 10");
  // Telegram/Instagram ichidagi brauzer: confirm() koʻrinmasdan "yoʻq" qaytaradi.
  await page.addInitScript(() => { window.confirm = () => false; });
  await page.goto("/profile");
  const remove = page.getByRole("button", { name: "Oʻchirish" });
  const dialog = page.getByRole("alertdialog");

  await remove.click();
  await expect(dialog).toContainText("Navoiy 10");
  // Tasodifiy Enter oʻchirmasin: fokus xavfsiz tugmada.
  await expect(dialog.getByRole("button", { name: "Ortga" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await remove.click();
  await answerConfirm(page, "Ortga");
  await remove.click();
  await page.mouse.click(5, 5);
  await expect(dialog).toHaveCount(0);
  // Yopilgan oynaning matni DOM'da yana bir lahza turadi: manzil faqat sahifaning oʻzidan qidiriladi.
  await expect(page.getByRole("main").getByText("Navoiy 10")).toBeVisible();

  await remove.click();
  await answerConfirm(page, "Oʻchirish");
  await expect(page.getByText("Navoiy 10")).toHaveCount(0);
  expect(await (await request.get(`${API}/addresses`, { headers: customer })).json()).toHaveLength(0);
});

test("savat: tez bosilgan «+» yoʻqolmaydi, zaxiradan oshmaydi; tugagan mahsulot rasmiylashtirishni toʻxtatadi", async ({ page, request }) => {
  await withProduct(request, { title: "Savat sinovi", stock: 4 }, async (product, admin) => {
    const customer = bearer(await signInUser(page, request, "+998961110002", "Savatchi"));
    await addToCart(request, customer, product.id);
    const quantity = async () => (await (await request.get(`${API}/cart`, { headers: customer })).json()).items[0]?.quantity;

    await page.goto("/cart");
    const plus = page.getByRole("button", { name: "Koʻpaytirish" });
    // Har soʻrov sekin: bosishlar javobni kutmaydi.
    await page.route("**/api/v1/cart/update", async (route) => { await new Promise((done) => setTimeout(done, 200)); await route.continue(); });
    for (let i = 0; i < 3; i++) await plus.click();
    await expect(page.getByRole("link", { name: "Rasmiylashtirish" })).toBeVisible();
    expect(await quantity()).toBe(4);

    await plus.click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Omborda buncha");
    expect(await quantity()).toBe(4);

    // Boshqa xaridor olib ketdi.
    const stock = (from: number, to: number) => request.put(`${API}/admin/products/${product.id}/stock`, { headers: admin, data: { stock_quantity: to, expected_quantity: from } });
    expect((await stock(4, 0)).status()).toBe(200);
    await page.reload();
    await expect(page.getByText("Tugagan", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Rasmiylashtirish" })).toBeDisabled();
    await page.goto("/checkout");
    await expect(page.getByRole("link", { name: "Savatni toʻgʻrilash" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Buyurtma berish|Toʻlovga oʻtish/ })).toBeDisabled();

    await page.goto("/cart");
    await page.getByRole("button", { name: "Oʻchirish: Savat sinovi" }).click();
    await expect(page.getByText("Savat boʻsh")).toBeVisible();
  });
});

test("sessiya: kirgan xaridor kirish sahifasida qolmaydi; sahifa yuklanguncha bosilgan «Savatga qoʻshish» ishlaydi", async ({ page, request }) => {
  await signInUser(page, request, "+998961110003", "Kirgan");
  await page.goto("/login?next=/delivery");
  await expect(page).toHaveURL(/\/delivery$/);

  await page.route("**/api/v1/auth/me", async (route) => { await new Promise((done) => setTimeout(done, 3000)); await route.continue(); });
  await page.goto("/p/demo-3");
  await page.getByRole("button", { name: "Savatga qoʻshish" }).click();
  await expect(page.getByText("Savatga qoʻshildi")).toBeVisible();
  await expect(page).toHaveURL(/\/p\/demo-3$/);
});

test("mehmon: yurakcha bosilganda kirishdan keyin tanlangan filtrga qaytadi; yoʻq sahifa oxirgisiga oʻtadi", async ({ page }) => {
  await page.goto("/catalog?category=kitoblar&sort=price_asc");
  await page.getByRole("button", { name: /Sevimlilarga qoʻshish/ }).first().click();
  await expect(page).toHaveURL(/\/login\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/catalog?category=kitoblar&sort=price_asc");

  await page.goto("/catalog?page=99&sort=price_asc");
  await expect(page).toHaveURL(/\/catalog\?sort=price_asc$/);
  await expect(page.locator("main h3").first()).toBeVisible();
});

test("mahsulot sahifasi: yashirilgan yoki oʻchirilgani ochilmaydi, yangi narx darhol koʻrinadi", async ({ page, request }) => {
  let slug = "";
  const open = async () => (await page.goto(`/p/${slug}`))?.status();
  await withProduct(request, { title: "Yashiriladigan mahsulot", stock: 2 }, async (product, admin) => {
    slug = product.slug;
    const edit = async (data: object) => expect((await request.patch(`${API}/admin/products/${product.id}`, { headers: admin, data })).status()).toBe(200);
    // Avval ochiladi: xato faqat sahifa keshga tushgandan keyin chiqardi.
    expect(await open()).toBe(200);
    await edit({ is_active: false });
    expect(await open()).toBe(404);
    await edit({ is_active: true, price: 12_000 });
    expect(await open()).toBe(200);
    await expect(page.getByText(/^12\s000 soʻm$/).first()).toBeVisible();
  });
  expect(await open()).toBe(404);
});

test("buyurtma: notoʻgʻri raqam — «topilmadi»; toʻlov sahifasidan «Orqaga» buyurtmaga olib boradi", async ({ page, request }) => {
  const customer = bearer(await signInUser(page, request, "+998961110004", "Qaytgan"));
  for (const id of ["abc", "99999999999", "0", "999999"]) {
    await page.goto(`/orders/${id}`);
    await expect(page.getByRole("heading", { name: "Bu sahifa topilmadi" })).toBeVisible();
  }
  expect((await page.goto("/p/99999999999"))?.status()).toBe(404);

  await withProduct(request, { title: "Toʻlov sinovi", stock: 2 }, async (product) => {
    await addAddress(request, customer, "Bogʻishamol 3");
    await addToCart(request, customer, product.id);
    await page.goto("/checkout");
    await page.getByLabel("Payme").check();
    await page.getByRole("button", { name: "Toʻlovga oʻtish" }).click();
    await page.waitForURL(/\/e2e-payme\//);
    await page.goBack();
    await expect(page).toHaveURL(/\/orders\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name: /^INB-/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Toʻlash" })).toBeEnabled();
    // Zaxira qaytsin.
    await page.getByRole("button", { name: "Bekor qilish" }).click();
    await answerConfirm(page, "Bekor qilish");
    await expect(page.getByText("Bekor qilindi").first()).toBeVisible();
  });
});

test("rasmiylashtirish: sahifa ochiq turganda narx oʻzgarsa, buyurtma yangi summa koʻrsatilgandan keyingina ochiladi", async ({ page, request }) => {
  const customer = bearer(await signInUser(page, request, "+998961110009", "Narx"));
  await withProduct(request, { title: "Narx sinovi", stock: 3 }, async (product, admin) => {
    await addAddress(request, customer, "Mustaqillik 9");
    await addToCart(request, customer, product.id);
    await page.goto("/checkout");
    await page.getByLabel(/Naqd/).check();
    const submit = page.getByRole("button", { name: "Buyurtma berish" });
    await expect(submit).toBeEnabled();
    expect((await request.patch(`${API}/admin/products/${product.id}`, { headers: admin, data: { price: 15_000 } })).status()).toBe(200);

    const orders = async () => (await (await request.get(`${API}/orders`, { headers: customer })).json()).items;
    await submit.click();
    // 10 000 → 15 000, yetkazish 20 000.
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText(/avval 30\s000.*endi 35\s000/);
    await expect(page).toHaveURL(/\/checkout$/);
    expect(await orders()).toHaveLength(0);

    await submit.click();
    await expect(page).toHaveURL(/\/orders\/\d+/);
    const [order] = await orders();
    expect(order.final_amount).toBe(35_000);
    expect((await request.post(`${API}/orders/${order.id}/cancel`, { headers: customer })).status()).toBeLessThan(300);
  });
});

test("admin roʻyxatlari: kechikkan javob yangisini bosmaydi; filtr va qidiruv «Orqaga» da saqlanadi, menyu tozalaydi", async ({ page, request }) => {
  const customer = bearer(await signInUser(page, request, "+998961110005", "Roʻyxat"));
  const address_id = await addAddress(request, customer, "Amir Temur 1");
  await withProduct(request, { title: "Roʻyxat sinovi", stock: 1 }, async (product) => {
    const created = await request.post(`${API}/orders`, { headers: customer, data: { items: [{ product_id: product.id, quantity: 1 }], address_id, payment_method: "CASH" } });
    expect(created.status(), await created.text()).toBe(201);
    const order = await created.json();

    await signInAdmin(page, request);
    // Birinchi (qisqa) soʻrovning javobi ikkinchisidan keyin keladi.
    await page.route(/\/api\/v1\/admin\/products\?.*q=Kon(&|$)/, async (route) => { await new Promise((done) => setTimeout(done, 1500)); await route.continue(); });
    await page.goto("/admin/products");
    const search = page.getByRole("searchbox", { name: "Nomi yoki SKU" });
    const slow = page.waitForResponse(/q=Kon(&|$)/);
    await search.fill("Kon");
    await page.waitForRequest(/q=Kon(&|$)/);
    await search.fill("Plastilin");
    await expect(page.getByRole("row", { name: /Plastilin/ })).toBeVisible();
    await slow;
    await expect(page.getByRole("row", { name: /Konstruktor/ })).toHaveCount(0);
    await expect(page.getByRole("row", { name: /Plastilin/ })).toBeVisible();

    await page.goto("/admin/orders?status=PENDING");
    await expect(page.getByLabel("Holat")).toHaveValue("PENDING");
    const found = page.waitForResponse(/\/admin\/orders\?.*q=961110005/);
    await page.getByRole("searchbox", { name: "Raqam yoki telefon" }).fill("961110005");
    await found;
    await expect(page.getByRole("row", { name: /\+998/ })).toHaveCount(1);
    // Telefon raqami — shaxsiy maʼlumot: manzil qatoriga chiqmaydi.
    expect(page.url()).not.toContain("961110005");
    await page.getByRole("link", { name: order.order_number }).click();
    await expect(page.getByRole("heading", { level: 1, name: order.order_number })).toBeVisible();
    await page.goBack();
    await expect(page.getByLabel("Holat")).toHaveValue("PENDING");
    await expect(page.getByRole("searchbox", { name: "Raqam yoki telefon" })).toHaveValue("961110005");
    await expect(page.getByRole("row", { name: /\+998/ })).toHaveCount(1);

    // Boshqa roʻyxatga eski qidiruv oʻtib ketmaydi.
    await page.getByRole("link", { name: "Xaridorlar" }).click();
    await expect(page.getByRole("searchbox", { name: "Telefon yoki ism" })).toHaveValue("");
    await page.goto("/admin/orders?status=CANCELLED");
    await page.getByRole("link", { name: "Buyurtmalar", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByLabel("Holat")).toHaveValue("");
    await expect(page.getByRole("link", { name: order.order_number })).toBeVisible();
    expect((await request.post(`${API}/orders/${order.id}/cancel`, { headers: customer })).status()).toBeLessThan(300);
  });
});

test("admin mahsulot: boʻsh zaxira 0 boʻlib saqlanmaydi; katta rasm oʻzbekcha rad etiladi; nom sarlavhada yangilanadi", async ({ page, request }) => {
  await withProduct(request, { title: "Forma sinovi", stock: 7 }, async (product, admin) => {
    await signInAdmin(page, request);
    await page.goto(`/admin/products/${product.id}`);
    const stock = page.getByLabel("Zaxira soni");
    await expect(stock).toHaveValue("7");
    await stock.fill("");
    await page.getByRole("button", { name: "Yangilash" }).click();
    expect((await (await request.get(`${API}/admin/products/${product.id}`, { headers: admin })).json()).stock_quantity).toBe(7);

    const file = page.locator('input[type="file"]');
    await file.setInputFiles({ name: "katta.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
    await expect(page.getByText("5 MB dan katta")).toBeVisible();
    // Maydon boʻshatilgan: xuddi shu fayl qayta tanlansa ham hodisa keladi.
    expect(await file.evaluate((input: HTMLInputElement) => input.files?.length)).toBe(0);

    // Muqova: ikkinchi rasm tanlansa, xaridor koʻradigan birinchi rasm oʻsha boʻladi.
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    await file.setInputFiles(["a", "b"].map((name) => ({ name: `${name}.png`, mimeType: "image/png", buffer: png })));
    await expect(page.getByText("Rasm yuklandi")).toBeVisible();
    const images = async (): Promise<Array<{ id: number }>> => (await (await request.get(`${API}/products/${product.id}`)).json()).images;
    const [first, second] = await images();
    await expect(page.getByText("Muqova", { exact: true })).toHaveCount(1);
    await page.getByRole("button", { name: "Muqova qilish: 2-rasm" }).click();
    await expect(page.getByText("Muqova oʻzgardi")).toBeVisible();
    expect((await images()).map((image) => image.id)).toEqual([second.id, first.id]);

    await page.getByLabel("Nomi").fill("Forma sinovi 2");
    await page.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Forma sinovi 2" })).toBeVisible();
    // Tarqatilgan havola nom oʻzgarganda ham ishlaydi.
    expect((await request.get(`${API}/products/${product.slug}`)).status()).toBe(200);

    // Yoʻq yozuv: admin menyusi joyida qoladi, xaridorlar katalogiga yuborilmaydi.
    for (const path of ["/admin/products/999999", "/admin/orders/999999", "/admin/orders/abc"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: "Bu sahifa topilmadi" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Buyurtmalar", exact: true })).toBeVisible();
    }

    // Kirgan admin kirish sahifasida qolmaydi.
    await page.goto("/admin/login");
    await expect(page).toHaveURL(/\/admin$/);
  });
});

test("xaridor: asosiy manzil oʻchirilsa keyingisi asosiy boʻladi; buyurtmalar sahifasi «Orqaga» da saqlanadi", async ({ page, request }) => {
  const customer = bearer(await signInUser(page, request, "+998961110006", "Sahifa"));
  const older = await addAddress(request, customer, "Eski 1");
  await addAddress(request, customer, "Yangi 2");
  await page.goto("/profile");
  const card = (address: string) => page.getByRole("main").locator("div", { hasText: address }).filter({ has: page.getByRole("button", { name: "Tahrirlash" }) }).last();
  await expect(card("Eski 1")).toContainText("Asosiy manzil");
  await card("Eski 1").getByRole("button", { name: "Oʻchirish" }).click();
  await answerConfirm(page, "Oʻchirish", "Eski 1");
  await expect(card("Yangi 2")).toContainText("Asosiy manzil");
  const left = (await (await request.get(`${API}/addresses`, { headers: customer })).json()) as Array<{ id: number; is_main: boolean }>;
  expect(left.map((a) => [a.id === older, a.is_main])).toEqual([[false, true]]);

  await withProduct(request, { title: "Sahifalash sinovi", stock: 25 }, async (product) => {
    const ids: number[] = [];
    for (let i = 0; i < 21; i++) {
      const created = await request.post(`${API}/orders`, { headers: { ...customer, "X-Forwarded-For": `10.98.0.${i}` }, data: { items: [{ product_id: product.id, quantity: 1 }], address_id: left[0].id, payment_method: "CASH" } });
      expect(created.status(), await created.text()).toBe(201);
      ids.push((await created.json()).id);
    }
    const orders = page.getByRole("main").getByRole("listitem").getByRole("link", { name: /^INB-/ });
    await page.goto("/orders");
    await expect(orders).toHaveCount(20);
    await page.getByRole("link", { name: "Keyingi sahifa" }).click();
    await expect(page).toHaveURL(/\/orders\?page=2$/);
    await expect(orders).toHaveCount(1);
    await orders.click();
    await expect(page).toHaveURL(new RegExp(`/orders/${ids[0]}$`));
    await page.goBack();
    await expect(page).toHaveURL(/\/orders\?page=2$/);
    await expect(orders).toHaveCount(1);
    // Oxirgidan keyingi sahifa oxirgisiga oʻtadi.
    await page.goto("/orders?page=50");
    await expect(page).toHaveURL(/\/orders\?page=2$/);
    for (const id of ids) expect((await request.post(`${API}/orders/${id}/cancel`, { headers: customer })).status()).toBeLessThan(300);
  });
});

test("admin mahsulot: ochiq sahifada saqlash yoki rasm yuklash sotilgan donani zaxiraga qaytarmaydi", async ({ page, request }) => {
  await withProduct(request, { title: "Qoldiq sinovi", stock: 10 }, async (product, admin) => {
    const saved = async () => (await (await request.get(`${API}/admin/products/${product.id}`, { headers: admin })).json()).stock_quantity;
    await signInAdmin(page, request);
    await page.goto(`/admin/products/${product.id}`);
    const stock = page.getByLabel("Zaxira soni");
    await expect(stock).toHaveValue("10");
    // Sahifa ochiq turganda ikki dona sotildi.
    expect((await request.put(`${API}/admin/products/${product.id}/stock`, { headers: admin, data: { stock_quantity: 8, expected_quantity: 10 } })).status()).toBe(200);

    // Bu javoblarda yangi qoldiq (8) keladi, lekin admin uni koʻrmagan: maydonda hali 10.
    await page.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Saqlandi")).toBeVisible();
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    await page.locator('input[type="file"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
    await expect(page.getByText("Rasm yuklandi")).toBeVisible();

    await page.getByRole("button", { name: "Yangilash" }).click();
    await expect(page.getByText(/Zaxira shu orada oʻzgardi|Zaxira shu orada o'zgardi/)).toBeVisible();
    expect(await saved()).toBe(8);
    // Endi haqiqiy qoldiq koʻrinadi va yangi son yoziladi.
    await expect(stock).toHaveValue("8");
    await stock.fill("12");
    await page.getByRole("button", { name: "Yangilash" }).click();
    await expect(page.getByText("Zaxira yangilandi")).toBeVisible();
    expect(await saved()).toBe(12);
  });
});

test("sessiya: boshqa oynada chiqilsa bu oyna ham mehmon boʻladi va qayta kirish mumkin", async ({ page, request, context }) => {
  await signInUser(page, request, "+998961110007", "Ikki oyna");
  await page.goto("/p/demo-3");
  const main = page.getByRole("main");
  await expect(page.getByRole("banner").getByRole("link", { name: /Ikki oyna|Profil/ }).first()).toBeVisible();

  const other = await context.newPage();
  await other.goto("/profile");
  await other.getByRole("button", { name: "Chiqish" }).click();
  await expect.poll(() => other.evaluate(() => localStorage.getItem("inbola.session"))).toBeNull();

  await main.getByRole("button", { name: "Savatga qoʻshish" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(page.getByLabel(/Telefon/)).toBeVisible();
  // Eski xato: sahifa xaridorni hali kirgan deb bilib, darhol orqaga qaytarardi.
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(/\/login\?next=/);

  // Boshqa oynada qayta kirilsa, bu oyna ham davom etadi.
  await signInUser(other, request, "+998961110008", "Yangi kirgan");
  await expect(page).toHaveURL(/\/p\/demo-3$/);
  await main.getByRole("button", { name: "Savatga qoʻshish" }).click();
  await expect(page.getByText("Savatga qoʻshildi")).toBeVisible();
});
