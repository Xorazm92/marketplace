import { createAddress, createTestApp, loginAdmin, loginUser, resetDatabase, seedCatalog, TestApp } from './harness';

describe('admin kontenti va katalog ro\'yxati (e2e)', () => {
  let t: TestApp;
  let auth: { Authorization: string };

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.app.close();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    t.sent.length = 0;
    auth = { Authorization: `Bearer ${await loginAdmin(t)}` };
  });

  it('yashirilgan bo\'lim admin ro\'yxatida qoladi va qaytariladi; ochiq ro\'yxatda ko\'rinmaydi', async () => {
    const created = await t.http().post('/api/v1/category').set(auth).send({ name: 'Sport', slug: 'sport' }).expect(201);
    await t.http().delete(`/api/v1/category/${created.body.id}`).set(auth).expect(200);
    expect((await t.http().get('/api/v1/category').expect(200)).body).toEqual([]);

    const hidden = await t.http().get('/api/v1/category/admin/all').set(auth).expect(200);
    expect(hidden.body).toEqual([expect.objectContaining({ slug: 'sport', is_active: false, _count: { products: 0 } })]);
    await t.http().get('/api/v1/category/admin/all').expect(401);

    await t.http().patch(`/api/v1/category/${created.body.id}`).set(auth).send({ is_active: true, name: 'Sport va oʻyin' }).expect(200);
    expect((await t.http().get('/api/v1/category').expect(200)).body).toEqual([expect.objectContaining({ name: 'Sport va oʻyin' })]);
  });

  it('brend logosiz ham yaratiladi, takror nom rad etiladi', async () => {
    const brand = await t.http().post('/api/v1/brand').set(auth).field('name', 'Bella').expect(201);
    expect(brand.body).toEqual(expect.objectContaining({ name: 'Bella', logo: '' }));
    await t.http().post('/api/v1/brand').set(auth).field('name', 'Bella').expect(400);
    await t.http().put(`/api/v1/brand/${brand.body.id}`).set(auth).field('name', 'Bella Kids').expect(200);
    expect((await t.http().get('/api/v1/brand').expect(200)).body.map((b: { name: string }) => b.name)).toEqual(['Bella Kids']);
  });

  it('bir xil nomli tuman boshqa viloyatda ochiladi, o\'sha viloyatda — yo\'q; ishlatilgan viloyat o\'chmaydi', async () => {
    const { region } = await seedCatalog(t);
    const other = await t.http().post('/api/v1/region').set(auth).send({ name: 'Jizzax viloyati' }).expect(201);
    await t.http().post('/api/v1/district').set(auth).send({ name: 'Yangiobod', region_id: region.id }).expect(201);
    await t.http().post('/api/v1/district').set(auth).send({ name: 'Yangiobod', region_id: other.body.id }).expect(201);
    await t.http().post('/api/v1/district').set(auth).send({ name: 'Yangiobod', region_id: region.id }).expect(400);

    const user = await loginUser(t);
    await createAddress(t, user.access_token, region.id);
    await t.http().delete(`/api/v1/region/${region.id}`).set(auth).expect(400);
    expect(await t.prisma.region.count()).toBe(2);
  });

  it('admin sharhni ko\'radi va o\'chiradi; xaridor tokeni o\'tmaydi', async () => {
    const { product } = await seedCatalog(t);
    const user = await loginUser(t);
    const review = await t.prisma.review.create({ data: { product_id: product.id, user_id: user.user.id, rating: 1, comment: 'Yomon soʻz' } });

    await t.http().get('/api/v1/admin/reviews').set('Authorization', `Bearer ${user.access_token}`).expect(401);
    const list = await t.http().get('/api/v1/admin/reviews').set(auth).expect(200);
    expect(list.body).toEqual(expect.objectContaining({ total: 1, items: [expect.objectContaining({ id: review.id, comment: 'Yomon soʻz', product: { id: product.id, title: product.title } })] }));

    await t.http().delete(`/api/v1/admin/reviews/${review.id}`).set(auth).expect(200);
    await t.http().delete(`/api/v1/admin/reviews/${review.id}`).set(auth).expect(404);
    expect((await t.http().get(`/api/v1/reviews/product/${product.id}/stats`).expect(200)).body.count).toBe(0);
  });

  it('narxi bir xil mahsulotlar sahifalashda takrorlanmaydi va tushib qolmaydi', async () => {
    const { product } = await seedCatalog(t);
    const ids = [product.id];
    for (let i = 0; i < 24; i++) {
      const row = await t.prisma.product.create({
        data: { title: `Mahsulot ${i}`, slug: `m-${i}`, description: 'x', price: 100000, currency_id: product.currency_id, is_checked: 'APPROVED', createdAt: product.createdAt },
      });
      ids.push(row.id);
    }
    // Qatorlarni qayta yozish ularning diskdagi (va tartibsiz so'rovdagi) o'rnini o'zgartiradi.
    const expected = [...ids].sort((a, b) => b - a);
    for (const sort of ['newest', 'price_asc', 'price_desc']) {
      const seen: number[] = [];
      for (let page = 1; page <= 5; page++) {
        await t.prisma.product.update({ where: { id: ids[page * 3] }, data: { material: `${sort}-${page}` } });
        const res = await t.http().get(`/api/v1/products?sort=${sort}&limit=5&page=${page}`).expect(200);
        seen.push(...res.body.items.map((item: { id: number }) => item.id));
      }
      expect([sort, seen]).toEqual([sort, expected]);
    }
  });

  it('manzil: "asosiy" belgisi yangisiga o\'tadi; viloyat almashganda tuman bo\'shatiladi', async () => {
    const { region } = await seedCatalog(t);
    const district = await t.prisma.district.create({ data: { name: 'Chilonzor', region_id: region.id } });
    const other = await t.prisma.region.create({ data: { name: 'Jizzax viloyati' } });
    const user = { Authorization: `Bearer ${(await loginUser(t)).access_token}` };
    const add = (address: string) => t.http().post('/api/v1/addresses').set(user).send({ name: 'Uy', region_id: region.id, district_id: district.id, address }).expect(201);
    const first = (await add('Birinchi 1')).body;
    const second = (await add('Ikkinchi 2')).body;
    expect([first.is_main, second.is_main]).toEqual([true, false]);

    await t.http().patch(`/api/v1/addresses/${second.id}`).set(user).send({ is_main: true }).expect(200);
    const list = (await t.http().get('/api/v1/addresses').set(user).expect(200)).body as Array<{ id: number; is_main: boolean }>;
    expect(list.map((a) => [a.id, a.is_main])).toEqual([[second.id, true], [first.id, false]]);

    const moved = await t.http().patch(`/api/v1/addresses/${second.id}`).set(user).send({ region_id: other.id, district_id: null }).expect(200);
    expect(moved.body).toEqual(expect.objectContaining({ is_main: true, district: null, region: { id: other.id, name: other.name } }));
  });

  it('asosiy manzil o\'chirilsa eng yangisi asosiy bo\'ladi; boshqasi o\'chirilsa asosiysi joyida qoladi', async () => {
    const { region } = await seedCatalog(t);
    const login = async (phone: string) => ({ Authorization: `Bearer ${(await loginUser(t, phone)).access_token}` });
    const user = await login('+998901112233');
    const other = await login('+998901112244');
    const add = async (headers: Record<string, string>, address: string) =>
      (await t.http().post('/api/v1/addresses').set(headers).send({ name: 'Uy', region_id: region.id, address }).expect(201)).body.id as number;
    const list = async (headers: Record<string, string>) =>
      ((await t.http().get('/api/v1/addresses').set(headers).expect(200)).body as Array<{ id: number; is_main: boolean }>).map((a) => [a.id, a.is_main]);
    const [a, b, c] = [await add(user, 'A 1'), await add(user, 'B 2'), await add(user, 'D 3')];
    const foreign = await add(other, 'Begona 4');

    await t.http().delete(`/api/v1/addresses/${a}`).set(user).expect(200);
    expect(await list(user)).toEqual([[c, true], [b, false]]);
    await t.http().delete(`/api/v1/addresses/${b}`).set(user).expect(200);
    expect(await list(user)).toEqual([[c, true]]);
    await t.http().delete(`/api/v1/addresses/${c}`).set(user).expect(200);
    expect(await list(user)).toEqual([]);
    expect(await list(other)).toEqual([[foreign, true]]);

    // Ilgari asosiysi o'chib, asosiysiz qolgan xaridor: yangi manzil asosiy bo'ladi.
    await t.prisma.address.updateMany({ where: { id: foreign }, data: { is_main: false } });
    const healed = await add(other, 'Yangi 5');
    expect(await list(other)).toEqual([[healed, true], [foreign, false]]);
  });

  it('muqova rasm tanlanadi: katalog, savat va buyurtma shuni ko\'rsatadi; begona rasm — 404', async () => {
    const { product, region } = await seedCatalog(t);
    const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
    const upload = t.http().post(`/api/v1/admin/products/${product.id}/images`).set(auth);
    for (let i = 0; i < 3; i++) upload.attach('images', png, { filename: `${i}.png`, contentType: 'image/png' });
    const images = (await upload.expect(201)).body.images as Array<{ id: number; url: string }>;
    const choose = (productId: number, imageId: number) => t.http().put(`/api/v1/admin/products/${productId}/images/${imageId}/primary`).set(auth);

    const chosen = (await choose(product.id, images[2].id).expect(200)).body.images as Array<{ id: number; is_primary: boolean }>;
    expect(chosen.map((image) => [image.id, image.is_primary])).toEqual([[images[2].id, true], [images[0].id, false], [images[1].id, false]]);
    expect((await t.http().get('/api/v1/products').expect(200)).body.items[0].images[0].url).toBe(images[2].url);

    const user = await loginUser(t);
    const customer = { Authorization: `Bearer ${user.access_token}` };
    await t.http().post('/api/v1/cart/add').set(customer).send({ product_id: product.id, quantity: 1 }).expect(201);
    expect((await t.http().get('/api/v1/cart').set(customer).expect(200)).body.items[0].product.product_image[0].url).toBe(images[2].url);
    const order = await t.http().post('/api/v1/orders').set(customer)
      .send({ items: [{ product_id: product.id, quantity: 1 }], address_id: await createAddress(t, user.access_token, region.id), payment_method: 'CASH' }).expect(201);
    expect(order.body.items[0].image).toBe(images[2].url);

    // Bir vaqtda ikki tanlov: baribir bitta muqova qoladi.
    await Promise.all([choose(product.id, images[0].id).expect(200), choose(product.id, images[1].id).expect(200)]);
    expect(await t.prisma.productImage.count({ where: { product_id: product.id, is_primary: true } })).toBe(1);

    const stranger = await t.prisma.product.create({ data: { title: 'Kitob', slug: 'kitob', description: 'x', price: 1, currency_id: product.currency_id, is_checked: 'APPROVED' } });
    await choose(stranger.id, images[0].id).expect(404);
    await choose(product.id, 999999).expect(404);
    expect(await t.prisma.productImage.count({ where: { product_id: product.id, is_primary: true } })).toBe(1);
    for (const image of images) await t.http().delete(`/api/v1/admin/products/${product.id}/images/${image.id}`).set(auth).expect(200);
  });

  it('sitemap: faqat ochiq mahsulotlar manzili', async () => {
    const { product } = await seedCatalog(t);
    await t.prisma.product.create({ data: { title: 'Yashirin', slug: 'yashirin', description: 'x', price: 1, currency_id: product.currency_id, is_checked: 'APPROVED', is_active: false } });
    expect((await t.http().get('/api/v1/products/sitemap').expect(200)).body).toEqual(['kubiklar']);
  });
});
