#!/usr/bin/env node
// Tayyor ro'yxatdan lokal bazaga ommaviy mahsulot kiritadi.
//   cd backend-main && npm run build
//   node ../scripts/import-catalog.mjs <katalog.json> <rasmlar-papkasi> [--commit]
// --commit bo'lmasa faqat tekshiradi, bazaga ulanmaydi.
//
// Katalog — massiv:
//   { "sku": "A-1", "title": "...", "description": "...", "price": 50000, "category": "kiyim",
//     "images": ["a.jpg"], "stock": 1, "is_active": true, ...UpsertProductDto'ning boshqa maydonlari }
//
// Yozuv admin paneldagi kabi DTO validatsiyasi va ProductsService orqali o'tadi: slug, valyuta va
// zaxira qoidalari ikki joyda takrorlanmasin.
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, extname, join } from 'node:path';

const [catalogPath, imagesDir, ...flags] = process.argv.slice(2);
if (!catalogPath || !imagesDir) {
  console.error('Foydalanish: node ../scripts/import-catalog.mjs <katalog.json> <rasmlar-papkasi> [--commit]');
  process.exit(2);
}

const require = createRequire(new URL('../backend-main/package.json', import.meta.url));
require('reflect-metadata');
require('dotenv').config({ quiet: true });
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { SetStockDto, UpsertProductDto } = require('./dist/catalog/dto.js');

// Backend rasmlarni shu nisbiy yo'ldan beradi (config/multer.config.ts), kengaytmalar ham o'shanga mos.
const UPLOADS = './public/uploads';
const IMAGE = /\.(jpg|png|webp)$/;

const items = JSON.parse(readFileSync(catalogPath, 'utf8')).map(({ category, images, stock = 0, ...dto }) => ({ category, images: images ?? [], stock, dto }));

const problems = [];
const seen = new Set();
for (const { dto, images, stock, category } of items) {
  const label = dto.sku ?? dto.title;
  const errors = await validate(plainToInstance(UpsertProductDto, dto), { whitelist: true, forbidNonWhitelisted: true });
  errors.push(...(await validate(plainToInstance(SetStockDto, { stock_quantity: stock, expected_quantity: 0 }))));
  if (errors.length) problems.push(`${label}: ${errors.map((e) => e.property).join(', ')}`);
  if (!dto.sku) problems.push(`${label}: sku yo'q — qayta ishga tushirilganda takror yaratilardi`);
  if (seen.has(dto.sku)) problems.push(`${label}: sku takror`);
  seen.add(dto.sku);
  if (!category) problems.push(`${label}: toifa yo'q`);
  if (!images.length) problems.push(`${label}: rasm yo'q`);
  for (const file of images) {
    if (basename(file) !== file || !IMAGE.test(file)) problems.push(`${label}: rasm nomi yaroqsiz (${file})`);
    else if (!existsSync(join(imagesDir, file))) problems.push(`${label}: rasm topilmadi (${file})`);
  }
}
console.log(`Tekshirildi: ${items.length}, muammo: ${problems.length}`);
if (problems.length) {
  console.error(problems.slice(0, 20).join('\n'));
  process.exit(1);
}
if (!flags.includes('--commit')) process.exit(0);

// Ommaviy yozuv prod bazaga tasodifan ketmasin.
const { hostname } = new URL(process.env.DATABASE_URL ?? 'postgresql://-/');
if (process.env.NODE_ENV === 'production' || !['127.0.0.1', 'localhost'].includes(hostname)) {
  console.error("DATABASE_URL lokal bazaga qaramayapti — to'xtatildi");
  process.exit(1);
}

const { PrismaClient } = require('@prisma/client');
const { ProductsService } = require('./dist/catalog/products.service.js');
const prisma = new PrismaClient();
const products = new ProductsService(prisma);
const done = { yaratildi: 0, davomEttirildi: 0, bor: 0, rasm: 0 };
try {
  const categories = new Map((await prisma.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));
  const unknown = [...new Set(items.map((i) => i.category))].filter((slug) => !categories.has(slug));
  if (unknown.length) throw new Error(`Bazada bunday toifa yo'q: ${unknown.join(', ')}`);
  mkdirSync(UPLOADS, { recursive: true });

  // Vitrina yangi qo'shilganini oldin ko'rsatadi: ro'yxatning boshi tepada chiqishi uchun oxiridan yoziladi.
  for (const { dto, images, stock, category } of items.toReversed()) {
    const row = await prisma.product.findUnique({ where: { sku: dto.sku }, select: { id: true, inventory: { select: { stock_quantity: true } }, _count: { select: { product_image: true } } } });
    // Rasmi bor mahsulot tugallangan: admin keyin o'zgartirgan narx yoki zaxira ustidan yozilmaydi.
    if (row?._count.product_image) {
      done.bor++;
      continue;
    }
    const id = row?.id ?? (await products.create(plainToInstance(UpsertProductDto, { ...dto, category_id: categories.get(category) }))).id;
    // Oldingi urinish zaxirani yozib, rasmda to'xtagan bo'lishi mumkin — ikkinchi marta yozilsa 409.
    if (stock > 0 && !row?.inventory?.stock_quantity) await products.setStock(id, plainToInstance(SetStockDto, { stock_quantity: stock, expected_quantity: 0 }));
    const files = images.map((file) => {
      const filename = `${randomUUID()}${extname(file)}`;
      copyFileSync(join(imagesDir, file), join(UPLOADS, filename));
      return { filename };
    });
    await products.addImages(id, files);
    done[row ? 'davomEttirildi' : 'yaratildi']++;
    done.rasm += files.length;
  }
} finally {
  await prisma.$disconnect();
}
console.log(done);
