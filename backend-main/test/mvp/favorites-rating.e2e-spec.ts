import { createAddress, createTestApp, loginAdmin, loginUser, resetDatabase, seedCatalog, TestApp } from './harness';

describe('sevimlilar va reyting (e2e)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.app.close();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    t.sent.length = 0;
  });

  it("sevimlilar: idempotent qo'shish/olib tashlash, katalog shaklida, yashirin mahsulot qo'shilmaydi", async () => {
    const { product } = await seedCatalog(t, { price: 65000 });
    const hidden = await t.prisma.product.create({
      data: { title: 'Yashirin', slug: 'yashirin', description: 'x', price: 1000, currency_id: product.currency_id, is_checked: 'APPROVED', is_active: false },
    });
    const user = await loginUser(t);
    const auth = { Authorization: `Bearer ${user.access_token}` };

    await t.http().get('/api/v1/wishlist').expect(401);
    // Yurakcha ikki marta bosilsa ham xato yo'q (tarmoq qayta yuborishi, ikki marta bosish).
    await t.http().post(`/api/v1/wishlist/product/${product.id}`).set(auth).expect(201);
    await t.http().post(`/api/v1/wishlist/product/${product.id}`).set(auth).expect(201);
    await t.http().post(`/api/v1/wishlist/product/${hidden.id}`).set(auth).expect(404);

    const list = await t.http().get('/api/v1/wishlist').set(auth).expect(200);
    expect(list.body.total_items).toBe(1);
    expect(list.body.items).toHaveLength(1);
    // Katalog kartasi bilan bir xil shakl: sahifa ProductCard'ni qayta ishlata oladi.
    expect(list.body.items[0]).toEqual(expect.objectContaining({ id: product.id, slug: 'kubiklar', title: 'Kubiklar', price: 65000, in_stock: true, images: [], rating: { average: null, count: 0 } }));
    expect(list.body.product_ids).toEqual([product.id]);

    // Keyin sotuvdan olingan mahsulot sevimlilarda ko'rinmaydi.
    await t.prisma.product.update({ where: { id: product.id }, data: { is_active: false } });
    expect((await t.http().get('/api/v1/wishlist').set(auth).expect(200)).body.items).toHaveLength(0);
    await t.prisma.product.update({ where: { id: product.id }, data: { is_active: true } });

    await t.http().delete(`/api/v1/wishlist/product/${product.id}`).set(auth).expect(200);
    await t.http().delete(`/api/v1/wishlist/product/${product.id}`).set(auth).expect(200);
    expect((await t.http().get('/api/v1/wishlist').set(auth).expect(200)).body.items).toHaveLength(0);
  });

  it("katalog va mahsulot sahifasida reyting: o'rtacha baho va sharhlar soni", async () => {
    const { product, region } = await seedCatalog(t);
    const admin = await loginAdmin(t);
    for (const [phone, rating] of [['+998901000001', 5], ['+998901000002', 4]] as const) {
      const user = await loginUser(t, phone);
      const addressId = await createAddress(t, user.access_token, region.id);
      const order = await t.http().post('/api/v1/orders').set('Authorization', `Bearer ${user.access_token}`).send({ items: [{ product_id: product.id, quantity: 1 }], address_id: addressId, payment_method: 'CASH' }).expect(201);
      for (const status of ['CONFIRMED', 'SHIPPED', 'DELIVERED']) {
        await t.http().patch(`/api/v1/admin/orders/${order.body.id}/status`).set('Authorization', `Bearer ${admin}`).send({ status }).expect(200);
      }
      await t.http().post('/api/v1/reviews').set('Authorization', `Bearer ${user.access_token}`).send({ product_id: product.id, rating }).expect(201);
    }
    const other = await t.prisma.product.create({ data: { title: 'Kitob', slug: 'kitob', description: 'x', price: 1000, currency_id: product.currency_id, is_checked: 'APPROVED' } });

    const list = await t.http().get('/api/v1/products').expect(200);
    const byId = Object.fromEntries(list.body.items.map((p: { id: number; rating: unknown }) => [p.id, p.rating]));
    expect(byId[product.id]).toEqual({ average: 4.5, count: 2 });
    expect(byId[other.id]).toEqual({ average: null, count: 0 });
    expect((await t.http().get(`/api/v1/products/${product.slug}`).expect(200)).body.rating).toEqual({ average: 4.5, count: 2 });
  });
});
