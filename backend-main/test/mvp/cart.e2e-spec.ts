import { createAddress, createTestApp, loginAdmin, loginUser, resetDatabase, seedCatalog, TestApp } from './harness';

describe('savat va mahsulot havolasi (e2e)', () => {
  let t: TestApp;
  let auth: { Authorization: string };
  let token: string;

  beforeAll(async () => {
    t = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    t.sent.length = 0;
    token = (await loginUser(t)).access_token;
    auth = { Authorization: `Bearer ${token}` };
  });
  afterAll(async () => {
    await t.app.close();
  });

  const cart = async () => (await t.http().get('/api/v1/cart').set(auth).expect(200)).body;
  const add = (product_id: number, quantity: number) => t.http().post('/api/v1/cart/add').set(auth).send({ product_id, quantity });
  const setQuantity = (cart_item_id: number, quantity: number) => t.http().put('/api/v1/cart/update').set(auth).send({ cart_item_id, quantity });

  it("savatdagi miqdor zaxira va mahsulot chegarasidan oshmaydi, kamaytirish esa har doim mumkin", async () => {
    const { product } = await seedCatalog(t, { stock: 3 });
    await t.prisma.product.update({ where: { id: product.id }, data: { max_order_quantity: 4 } });

    await add(product.id, 5).expect(400);
    await add(product.id, 3).expect(201);
    const over = await add(product.id, 1).expect(400);
    expect(over.body.message).toContain('Savatingizda 3 ta bor');
    // Zaxira soni xaridorga aytilmaydi: na javobda, na xato matnida.
    expect(over.body.message).not.toContain('Omborda 3');

    const [item] = (await cart()).items;
    expect(item).toEqual(expect.objectContaining({ quantity: 3, problem: null }));
    expect(item.product).not.toHaveProperty('inventory');
    await setQuantity(item.id, 4).expect(400);
    await setQuantity(item.id, 5).expect(400);
    expect((await cart()).items[0].quantity).toBe(3);

    // Boshqa xaridor olib ketdi: savat muammoni aytadi, kamaytirish bilan tuzaladi.
    await t.prisma.inventory.update({ where: { product_id: product.id }, data: { stock_quantity: 1 } });
    expect((await cart()).items[0].problem).toEqual(expect.any(String));
    await setQuantity(item.id, 2).expect(200);
    const fixed = await setQuantity(item.id, 1).expect(200);
    expect(fixed.body.items[0].problem).toBeNull();
  });

  it("buyurtma rad etadigan har bir holat savatda oldindan ko'rinadi", async () => {
    const { product, region } = await seedCatalog(t, { stock: 5 });
    const address_id = await createAddress(t, token, region.id);
    await add(product.id, 2).expect(201);
    const order = (quantity: number) =>
      t.http().post('/api/v1/orders').set(auth).send({ items: [{ product_id: product.id, quantity }], address_id, payment_method: 'CASH' });

    const cases: Array<[string, () => Promise<unknown>]> = [
      ['yashirilgan', () => t.prisma.product.update({ where: { id: product.id }, data: { is_active: false } })],
      ['tugagan', () => t.prisma.inventory.update({ where: { product_id: product.id }, data: { stock_quantity: 0 } })],
      ['zaxiradan ko\'p', () => t.prisma.inventory.update({ where: { product_id: product.id }, data: { stock_quantity: 1 } })],
      ['minimaldan kam', () => t.prisma.product.update({ where: { id: product.id }, data: { min_order_quantity: 3 } })],
      ['maksimaldan ko\'p', () => t.prisma.product.update({ where: { id: product.id }, data: { max_order_quantity: 1 } })],
    ];
    for (const [name, breakIt] of cases) {
      await breakIt();
      expect([name, (await cart()).items[0].problem]).toEqual([name, expect.any(String)]);
      expect([name, (await order(2)).status]).toEqual([name, 400]);
      await t.prisma.product.update({ where: { id: product.id }, data: { is_active: true, min_order_quantity: 1, max_order_quantity: null } });
      await t.prisma.inventory.update({ where: { product_id: product.id }, data: { stock_quantity: 5 } });
    }

    expect((await cart()).items[0].problem).toBeNull();
    await order(2).expect(201);
  });

  it('minimaldan past savatni bosqichma-bosqich minimalga yetkazish mumkin', async () => {
    const { product } = await seedCatalog(t, { stock: 5 });
    await add(product.id, 1).expect(201);
    await t.prisma.product.update({ where: { id: product.id }, data: { min_order_quantity: 3 } });
    const [item] = (await cart()).items;
    await setQuantity(item.id, 2).expect(200);
    expect((await setQuantity(item.id, 3).expect(200)).body.items[0].problem).toBeNull();
  });

  it('yangi xaridorning savati bir vaqtda ikki joydan ochilsa ham bitta yaratiladi', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => t.http().get('/api/v1/cart').set(auth)));
    expect(results.map((res) => res.status)).toEqual(Array(8).fill(200));
    expect(await t.prisma.cart.count()).toBe(1);
  });

  it("satrlar tartibi miqdor o'zgarganda ham saqlanadi", async () => {
    const { product } = await seedCatalog(t);
    const second = await t.prisma.product.create({
      data: { title: 'Kitob', slug: 'kitob', description: 'x', price: 20000, currency_id: product.currency_id, is_checked: 'APPROVED', inventory: { create: { stock_quantity: 5 } } },
    });
    await add(product.id, 1).expect(201);
    await add(second.id, 1).expect(201);
    const before = (await cart()).items.map((item: { id: number }) => item.id);
    await setQuantity(before[0], 2).expect(200);
    await setQuantity(before[0], 3).expect(200);
    expect((await cart()).items.map((item: { id: number }) => item.id)).toEqual(before);
  });

  it("asosiy rasm o'chirilsa, buyurtma va savat keyingi rasmni ko'rsatadi; yangi rasm muqovani almashtirmaydi", async () => {
    const { product, region } = await seedCatalog(t);
    const admin = { Authorization: `Bearer ${await loginAdmin(t)}` };
    const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
    const upload = (count: number) => {
      const req = t.http().post(`/api/v1/admin/products/${product.id}/images`).set(admin);
      for (let i = 0; i < count; i++) req.attach('images', png, { filename: `${i}.png`, contentType: 'image/png' });
      return req.expect(201);
    };
    const [primary, next] = (await upload(2)).body.images;
    expect([primary.is_primary, next.is_primary]).toEqual([true, false]);
    await t.http().delete(`/api/v1/admin/products/${product.id}/images/${primary.id}`).set(admin).expect(200);
    const after = (await upload(1)).body.images;
    expect(after[0].url).toBe(next.url);

    await add(product.id, 1).expect(201);
    expect((await cart()).items[0].product.product_image[0].url).toBe(next.url);
    const order = await t.http().post('/api/v1/orders').set(auth)
      .send({ items: [{ product_id: product.id, quantity: 1 }], address_id: await createAddress(t, token, region.id), payment_method: 'CASH' }).expect(201);
    expect(order.body.items[0].image).toBe(next.url);
  });

  it("nomi o'zgargan mahsulotning eski havolasi ishlayveradi; juda uzun raqam — 404, 500 emas", async () => {
    const { product } = await seedCatalog(t);
    const admin = { Authorization: `Bearer ${await loginAdmin(t)}` };
    await t.http().patch(`/api/v1/admin/products/${product.id}`).set(admin).send({ title: 'Kubiklar 2' }).expect(200);
    const res = await t.http().get(`/api/v1/products/${product.slug}`).expect(200);
    expect(res.body.title).toBe('Kubiklar 2');
    await t.http().get('/api/v1/products/99999999999').expect(404);
  });
});
