import { expect, test } from "@playwright/test";
import { signInUser } from "./helpers";

test("sevimlilar: mehmon kirishga yoʻnaltiriladi; yurakcha → Sevimlilar sahifasi → olib tashlash", async ({ page, request }) => {
  await page.goto("/catalog");
  await page.getByRole("button", { name: "Sevimlilarga qoʻshish: Plastilin 12 rang" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);

  await signInUser(page, request, "+998951110001", "Sevimli");
  await page.goto("/catalog");
  const heart = page.getByRole("button", { name: "Sevimlilarga qoʻshish: Plastilin 12 rang" });
  await heart.click();
  await expect(page.getByRole("button", { name: "Sevimlilardan olib tashlash: Plastilin 12 rang" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /Sevimlilar \(1\)/ })).toBeVisible();

  // Mahsulot sahifasida ham belgilangan, sahifa qayta ochilganda saqlanadi.
  await page.getByRole("link", { name: /Plastilin 12 rang/ }).first().click();
  await expect(page.getByRole("button", { name: /Sevimlilardan olib tashlash/ }).first()).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("link", { name: /Sevimlilar \(1\)/ }).click();
  await expect(page).toHaveURL(/\/favorites$/);
  await expect(page.getByRole("heading", { name: "Sevimlilar" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Plastilin 12 rang/ })).toBeVisible();
  await page.getByRole("button", { name: "Sevimlilardan olib tashlash: Plastilin 12 rang" }).click();
  await expect(page.getByText("Sevimlilar hozircha boʻsh")).toBeVisible();
});

test("header: katta qidiruv; katalogda boʻlimlar kartochkalari va reyting", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Qidirish" }).first();
  await search.fill("kitob");
  await page.getByRole("button", { name: "Qidirish" }).first().click();
  await expect(page).toHaveURL(/\/catalog\?q=kitob/);

  await page.goto("/catalog");
  const tiles = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expect(tiles.getByRole("link", { name: "Kiyim-kechak" })).toBeVisible();
  await tiles.getByRole("link", { name: "Kitoblar" }).click();
  await expect(page).toHaveURL(/category=kitoblar/);
  await expect(page.getByRole("heading", { level: 1, name: "Kitoblar" })).toBeVisible();
});
