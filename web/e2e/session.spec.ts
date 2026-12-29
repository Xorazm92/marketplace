import { expect, test, type Page } from "@playwright/test";
import { API, signInAdmin, signInUser } from "./helpers";

// Access token 15 daqiqada eskiradi; refresh token esa hali yaroqli.
const expireAccess = (page: Page) =>
  page.evaluate(() => {
    const tokens = JSON.parse(localStorage.getItem("inbola.session")!);
    localStorage.setItem("inbola.session", JSON.stringify({ ...tokens, access_token: "eskirgan" }));
  });
const storedSession = (page: Page) => page.evaluate(() => localStorage.getItem("inbola.session"));

test("sessiya: yangilash paytida server 502 bersa (deploy), xaridor hisobidan chiqarib yuborilmaydi", async ({ page, request }) => {
  await signInUser(page, request, "+998941110011", "Sabrli");
  await expireAccess(page);
  await page.route("**/api/v1/auth/refresh", (route) => route.fulfill({ status: 502, json: { message: "Server vaqtincha javob bermayapti" } }));
  const refused = page.waitForResponse("**/api/v1/auth/refresh");
  await page.goto("/catalog");
  await refused;
  await page.waitForLoadState("networkidle");
  expect(await storedSession(page)).not.toBeNull();

  // Server qaytdi: SMS kodsiz, oʻzi tiklanadi.
  await page.unroute("**/api/v1/auth/refresh");
  await page.goto("/orders");
  await expect(page.getByText("Hali buyurtma yoʻq")).toBeVisible();
});

test("sessiya: ikki oyna bir vaqtda yangilansa ham ikkalasi hisobda qoladi", async ({ page, context, request }) => {
  await signInUser(page, request, "+998941110012", "Ikki oyna");
  await expireAccess(page);
  // Kechikish: ikkinchi oyna birinchisining javobidan oldin yangilashga ulgursin.
  await context.route("**/api/v1/auth/refresh", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  const second = await context.newPage();
  await Promise.all([page.goto("/orders"), second.goto("/orders")]);
  await expect(page.getByText("Hali buyurtma yoʻq")).toBeVisible();
  await expect(second.getByText("Hali buyurtma yoʻq")).toBeVisible();
  expect(await storedSession(page)).not.toBeNull();
});

test("sessiya: boshqa oyna yangilagan token kech yetib kelsa, eski token rad etilishi sessiyani oʻchirmaydi", async ({ page, request }) => {
  const old = await signInUser(page, request, "+998941110078", "Kechikkan");
  await expireAccess(page);
  // Navbat boʻshagan, lekin localStorage hali eski: soʻrov eski token bilan ketadi, yangisi shu orada yetib keladi.
  await page.route("**/api/v1/auth/refresh", async (route) => {
    const res = await request.post(`${API}/auth/refresh`, { data: { refresh_token: old.refresh_token } });
    expect(res.status()).toBe(200);
    await page.evaluate((tokens) => localStorage.setItem("inbola.session", tokens), JSON.stringify(await res.json()));
    await route.continue();
  });
  const refused = page.waitForResponse("**/api/v1/auth/refresh");
  await page.goto("/orders");
  expect((await refused).status()).toBe(401);
  await expect(page.getByText("Hali buyurtma yoʻq")).toBeVisible();
  expect(await storedSession(page)).not.toBeNull();
});

test("sessiya: admin boshqa oynada chiqsa yoki kirsa, bu oyna ham buni biladi", async ({ page, context, request }) => {
  const dashboard = page.getByRole("heading", { name: "Umumiy holat" });
  await signInAdmin(page, request);
  await page.goto("/admin");
  await expect(dashboard).toBeVisible();

  const second = await context.newPage();
  await second.goto("/admin");
  await second.getByRole("button", { name: "Chiqish" }).click();
  await expect(second.getByRole("heading", { name: "Admin kirishi" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Admin kirishi" })).toBeVisible();

  await signInAdmin(second, request);
  await expect(dashboard).toBeVisible();
});
