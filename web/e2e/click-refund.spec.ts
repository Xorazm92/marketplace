import { createHash } from "crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { API, adminToken, bearer, signInAdmin, signInUser } from "./helpers";

// Click oʻrnida testning oʻzi: Prepare va Complete tasodifiy kalit bilan imzolanadi.
async function payWithClick(request: APIRequestContext, orderId: number, amount: number) {
  const send = async (step: "prepare" | "complete", prepareId?: number) => {
    const form = { click_trans_id: `9${orderId}`, service_id: "1001", merchant_trans_id: String(orderId), amount: amount.toFixed(2), action: step === "prepare" ? "0" : "1", error: "0", sign_time: "2026-12-24 12:00:00" };
    const raw = `${form.click_trans_id}${form.service_id}${process.env.E2E_CLICK_KEY}${form.merchant_trans_id}${prepareId ?? ""}${form.amount}${form.action}${form.sign_time}`;
    const res = await request.post(`${API}/payments/click/${step}`, {
      form: { ...form, ...(prepareId ? { merchant_prepare_id: String(prepareId) } : {}), sign_string: createHash("md5").update(raw).digest("hex") },
    });
    const body = (await res.json()) as { error: number; merchant_prepare_id?: number };
    expect(body.error).toBe(0);
    return body;
  };
  await send("complete", (await send("prepare")).merchant_prepare_id);
}

test("Click: pul kabinetdan qaytarilgach super admin buyurtmani yopadi; oddiy admin yopa olmaydi", async ({ page, request }) => {
  const customer = bearer(await signInUser(page, request, "+998941110014", "Klikchi"));
  const product = await (await request.get(`${API}/products/demo-4`)).json();
  const [region] = await (await request.get(`${API}/region`)).json();
  const address = await (await request.post(`${API}/addresses`, { headers: customer, data: { name: "Uy", region_id: region.id, address: "Chilonzor 1" } })).json();
  const created = await request.post(`${API}/orders`, { headers: customer, data: { items: [{ product_id: product.id, quantity: 1 }], address_id: address.id, payment_method: "CLICK" } });
  expect(created.status(), await created.text()).toBe(201);
  const order = await created.json();
  await payWithClick(request, order.id, order.final_amount);

  // Oddiy admin: nima qilish kerakligi yozilgan, lekin tugma yoʻq.
  const plain = { phone_number: "+998909990078", password: "e2e-plain-admin-password" };
  const root = await adminToken(request);
  expect((await request.post(`${API}/admin/admins`, { headers: bearer(root), data: { ...plain, first_name: "Oddiy", last_name: "Admin", role: "ADMIN" } })).status()).toBe(201);
  await signInAdmin(page, request, plain);
  await page.goto(`/admin/orders/${order.id}`);
  await expect(page.getByText("buni super admin belgilaydi")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pul qaytarildi" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Bekor qilindi" })).toHaveCount(0);

  await signInAdmin(page, request);
  await page.goto(`/admin/orders/${order.id}`);
  const mark = page.getByRole("button", { name: "Pul qaytarildi" });
  await expect(mark).toBeDisabled();
  await page.getByLabel("Click kabinetidagi qaytarish raqami yoki izoh").fill("Qaytarish 445566");
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("haqiqatan qaytarildimi");
    return dialog.accept();
  });
  await mark.click();
  await expect(page.getByText("Bu buyurtma yakunlangan.")).toBeVisible();
  await expect(page.getByText("Qaytarilgan").first()).toBeVisible();
  await expect(page.getByText(/Qaytarish 445566/)).toBeVisible();

  // Xaridor sababini koʻradi.
  await page.goto(`/orders/${order.id}`);
  await expect(page.getByText("Sabab: Click orqali pul qaytarildi")).toBeVisible();
});
