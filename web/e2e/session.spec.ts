import { expect, test, type Page } from "@playwright/test";
import { signInUser } from "./helpers";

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
