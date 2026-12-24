import "server-only";

// Do'kon telefoni muhitdan olinadi (SUPPORT_PHONE). Berilmasa, saytda telefon va "Aloqa" sahifasi
// umuman chiqmaydi: o'ylab topilgan raqam xaridorni begona odamga qo'ng'iroq qildirardi.
export const supportPhone = process.env.SUPPORT_PHONE?.trim() || null;
export const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
