import { CLICK_SERVICE, clickSign, createAddress, createTestApp, loginAdmin, loginUser, paymeAuth, resetDatabase, seedCatalog, TestApp } from './harness';

describe("to'lovlar (e2e)", () => {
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

  async function placeOrder(method: 'PAYME' | 'CLICK', stock = 5) {
    const { product, region } = await seedCatalog(t, { stock, price: 100000 });
    const user = await loginUser(t);
    const addressId = await createAddress(t, user.access_token, region.id);
    const res = await t.http()
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${user.access_token}`)
      .send({ items: [{ product_id: product.id, quantity: 1 }], address_id: addressId, payment_method: method })
      .expect(201);
    return { order: res.body, user }; // final_amount = 100000 + 15000
  }

  describe('Payme', () => {
    const rpc = (method: string, params: object, auth = paymeAuth) =>
      t.http().post('/api/v1/payments/payme').set('Authorization', auth).send({ jsonrpc: '2.0', id: 7, method, params });

    it('Authorization\'siz -32504, bazaga tegmaydi', async () => {
      const res = await t.http().post('/api/v1/payments/payme').send({ id: 1, method: 'PerformTransaction', params: { id: 'x' } }).expect(200);
      expect(res.body.error.code).toBe(-32504);
      expect(res.body.id).toBe(1);
    });

    it("to'liq oqim: Check → Create → Perform, takroriy chaqiruvlar idempotent", async () => {
      const { order, user } = await placeOrder('PAYME');
      const account = { order_id: String(order.id) };

      expect((await rpc('CheckPerformTransaction', { amount: 100, account })).body.error.code).toBe(-31001);
      expect((await rpc('CheckPerformTransaction', { amount: 11500000, account: { order_id: '999' } })).body.error.code).toBe(-31050);
      expect((await rpc('CheckPerformTransaction', { amount: 11500000, account })).body.result).toEqual({ allow: true });

      const create = await rpc('CreateTransaction', { id: 'pm-1', time: Date.now(), amount: 11500000, account });
      expect(create.body.result.state).toBe(1);
      const again = await rpc('CreateTransaction', { id: 'pm-1', time: Date.now(), amount: 11500000, account });
      expect(again.body.result.transaction).toBe(create.body.result.transaction);
      // Bitta buyurtmaga ikkinchi ochiq tranzaksiya yo'q.
      expect((await rpc('CreateTransaction', { id: 'pm-2', time: Date.now(), amount: 11500000, account })).body.error.code).toBe(-31050);

      const perform = await rpc('PerformTransaction', { id: 'pm-1' });
      expect(perform.body.result.state).toBe(2);
      const performAgain = await rpc('PerformTransaction', { id: 'pm-1' });
      expect(performAgain.body.result.perform_time).toBe(perform.body.result.perform_time);

      const mine = await t.http().get(`/api/v1/orders/${order.id}`).set('Authorization', `Bearer ${user.access_token}`).expect(200);
      expect(mine.body).toEqual(expect.objectContaining({ status: 'CONFIRMED', payment_status: 'PAID' }));
      expect(await t.prisma.orderPayment.count()).toBe(1);

      const check = await rpc('CheckTransaction', { id: 'pm-1' });
      expect(check.body.result).toEqual(expect.objectContaining({ state: 2, reason: null }));
      const statement = await rpc('GetStatement', { from: 0, to: Date.now() + 1000 });
      expect(statement.body.result.transactions).toHaveLength(1);
    });

    it('bajarilgandan keyin bekor qilish: pul qaytadi, zaxira tiklanadi', async () => {
      const { order } = await placeOrder('PAYME', 5);
      const account = { order_id: String(order.id) };
      await rpc('CreateTransaction', { id: 'pm-1', time: Date.now(), amount: 11500000, account });
      await rpc('PerformTransaction', { id: 'pm-1' });
      const cancel = await rpc('CancelTransaction', { id: 'pm-1', reason: 5 });
      expect(cancel.body.result.state).toBe(-2);
      const fresh = await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(fresh).toEqual(expect.objectContaining({ status: 'CANCELLED', payment_status: 'REFUNDED' }));
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(5);
      // Takroriy bekor qilish zaxirani yana qo'shmaydi.
      await rpc('CancelTransaction', { id: 'pm-1', reason: 5 });
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(5);
    });

    it('yetkazilgan buyurtmada pul qaytarish rad etiladi (-31007)', async () => {
      const { order } = await placeOrder('PAYME');
      const account = { order_id: String(order.id) };
      await rpc('CreateTransaction', { id: 'pm-1', time: Date.now(), amount: 11500000, account });
      await rpc('PerformTransaction', { id: 'pm-1' });
      await t.prisma.order.update({ where: { id: order.id }, data: { status: 'DELIVERED' } });
      expect((await rpc('CancelTransaction', { id: 'pm-1', reason: 5 })).body.error.code).toBe(-31007);
      // Rad etilgan qaytarish hech narsani o'zgartirmaydi.
      expect((await t.prisma.orderPayment.findFirstOrThrow()).status).toBe('PAID');
      expect(await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toEqual(expect.objectContaining({ status: 'DELIVERED', payment_status: 'PAID' }));
    });

    it('12 soatdan eski tranzaksiya bajarilmaydi, buyurtma qayta to\'lash uchun ochiq qoladi', async () => {
      const { order } = await placeOrder('PAYME');
      const account = { order_id: String(order.id) };
      await rpc('CreateTransaction', { id: 'pm-old', time: Date.now() - 13 * 3600_000, amount: 11500000, account });
      expect((await rpc('PerformTransaction', { id: 'pm-old' })).body.error.code).toBe(-31008);
      expect((await rpc('CheckTransaction', { id: 'pm-old' })).body.result).toEqual(expect.objectContaining({ state: -1, reason: 4 }));
      expect((await rpc('CreateTransaction', { id: 'pm-new', time: Date.now(), amount: 11500000, account })).body.result.state).toBe(1);
    });

    it("Create'dan keyin bekor qilingan buyurtma Perform bilan to'langan bo'lib qolmaydi (-31008)", async () => {
      const { order, user } = await placeOrder('PAYME', 5);
      const account = { order_id: String(order.id) };
      await rpc('CreateTransaction', { id: 'pm-1', time: Date.now(), amount: 11500000, account });
      await t.http().post(`/api/v1/orders/${order.id}/cancel`).set('Authorization', `Bearer ${user.access_token}`).expect(201);
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(5);

      // Takroriy urinish ham o'tmaydi.
      expect((await rpc('PerformTransaction', { id: 'pm-1' })).body.error.code).toBe(-31008);
      expect((await rpc('PerformTransaction', { id: 'pm-1' })).body.error.code).toBe(-31008);

      const fresh = await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(fresh).toEqual(expect.objectContaining({ status: 'CANCELLED', payment_status: 'PENDING', paid_at: null }));
      expect(await t.prisma.orderPayment.findFirstOrThrow()).toEqual(expect.objectContaining({ status: 'PENDING', provider_state: 1, performed_at: null }));
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(5);

      // Payme bajarilmagan tranzaksiyani o'zi bekor qiladi; yangi tranzaksiya ham ochilmaydi.
      expect((await rpc('CancelTransaction', { id: 'pm-1', reason: 3 })).body.result.state).toBe(-1);
      expect((await rpc('CreateTransaction', { id: 'pm-2', time: Date.now(), amount: 11500000, account })).body.error.code).toBe(-31050);
    });

    it("Perform va xaridor bekor qilishi bir vaqtda kelsa: yo to'langan, yo bekor — ikkalasi emas", async () => {
      for (let round = 0; round < 5; round++) {
        await resetDatabase(t.prisma);
        t.sent.length = 0;
        const { order, user } = await placeOrder('PAYME', 5);
        await rpc('CreateTransaction', { id: 'pm-1', time: Date.now(), amount: 11500000, account: { order_id: String(order.id) } });
        await Promise.all([
          rpc('PerformTransaction', { id: 'pm-1' }),
          t.http().post(`/api/v1/orders/${order.id}/cancel`).set('Authorization', `Bearer ${user.access_token}`),
        ]);
        const fresh = await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
        const payment = await t.prisma.orderPayment.findFirstOrThrow();
        const stock = (await t.prisma.inventory.findFirst())!.stock_quantity;
        if (fresh.status === 'CANCELLED') {
          expect([fresh.payment_status, payment.status, stock]).toEqual(['PENDING', 'PENDING', 5]);
        } else {
          expect([fresh.status, fresh.payment_status, payment.status, stock]).toEqual(['CONFIRMED', 'PAID', 'PAID', 4]);
        }
      }
    });

    it("to'langan buyurtmani xaridor ham, cancel() ham bekor qila olmaydi", async () => {
      const { order, user } = await placeOrder('PAYME', 5);
      await rpc('CreateTransaction', { id: 'pm-1', time: Date.now(), amount: 11500000, account: { order_id: String(order.id) } });
      await rpc('PerformTransaction', { id: 'pm-1' });
      await t.http().post(`/api/v1/orders/${order.id}/cancel`).set('Authorization', `Bearer ${user.access_token}`).expect(400);

      const { OrderService } = await import('../../src/order/order.service');
      const orders = t.app.get(OrderService);
      expect(await t.prisma.$transaction((tx) => orders.cancel(tx, order.id, 'test'))).toBe(false);
      expect(await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toEqual(expect.objectContaining({ status: 'CONFIRMED', payment_status: 'PAID' }));
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(4);
    });

    it("markOrderPaid bekor qilingan buyurtmani o'zgartirmaydi va false qaytaradi", async () => {
      const { order, user } = await placeOrder('PAYME', 5);
      await t.http().post(`/api/v1/orders/${order.id}/cancel`).set('Authorization', `Bearer ${user.access_token}`).expect(201);
      const { markOrderPaid } = await import('../../src/payments/order-payment-state');
      expect(await t.prisma.$transaction((tx) => markOrderPaid(tx, order.id, 'Payme'))).toBe(false);
      expect(await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toEqual(expect.objectContaining({ status: 'CANCELLED', payment_status: 'PENDING' }));
      expect(await t.prisma.orderTracking.count({ where: { order_id: order.id, status: 'CONFIRMED' } })).toBe(0);
    });

    it("boshqa buyurtma summasi yoki boshqa usuldagi buyurtma bilan to'lab bo'lmaydi", async () => {
      const { order } = await placeOrder('CLICK');
      // CLICK buyurtmasi Payme orqali to'lanmaydi.
      expect((await rpc('CheckPerformTransaction', { amount: 11500000, account: { order_id: String(order.id) } })).body.error.code).toBe(-31050);
      expect((await rpc('CreateTransaction', { id: 'pm-x', time: Date.now(), amount: 11500000, account: { order_id: String(order.id) } })).body.error.code).toBe(-31050);
      expect(await t.prisma.orderPayment.count()).toBe(0);
    });

    it("bunday raqamli buyurtma bo'lishi mumkin emas (int4'dan katta, kasr, harf): -31050", async () => {
      for (const order_id of ['2147483648', '99999999999999999999', '-1', '1.5', 'abc', '']) {
        const res = await rpc('CheckPerformTransaction', { amount: 100, account: { order_id } });
        expect([order_id, res.body.error.code]).toEqual([order_id, -31050]);
      }
    });

    it('checkout URL summani buyurtmadan oladi', async () => {
      const { order, user } = await placeOrder('PAYME');
      const res = await t.http().post(`/api/v1/payments/checkout/${order.id}`).set('Authorization', `Bearer ${user.access_token}`).expect(200);
      const decoded = Buffer.from(res.body.payment_url.split('/').pop(), 'base64').toString();
      expect(decoded).toContain(`ac.order_id=${order.id};a=11500000;`);
    });
  });

  describe('Click', () => {
    const base = (orderId: number, extra: Record<string, string | number> = {}) => ({
      click_trans_id: 555,
      service_id: CLICK_SERVICE,
      click_paydoc_id: 1,
      merchant_trans_id: String(orderId),
      amount: '115000.00',
      action: 0,
      error: 0,
      error_note: 'Success',
      sign_time: '2026-09-29 12:00:00',
      ...extra,
    });
    const prepare = (p: Record<string, any>) => t.http().post('/api/v1/payments/click/prepare').type('form').send({ ...p, sign_string: clickSign(p, false) });
    const complete = (p: Record<string, any>) => t.http().post('/api/v1/payments/click/complete').type('form').send({ ...p, sign_string: clickSign(p, true) });

    it('Prepare → Complete (form-urlencoded), takroriy Complete -4', async () => {
      const { order } = await placeOrder('CLICK');
      const prep = await prepare(base(order.id)).expect(200);
      expect(prep.body).toEqual(expect.objectContaining({ error: 0, merchant_prepare_id: expect.any(Number) }));

      const done = await complete(base(order.id, { action: 1, merchant_prepare_id: prep.body.merchant_prepare_id })).expect(200);
      expect(done.body).toEqual(expect.objectContaining({ error: 0, merchant_confirm_id: prep.body.merchant_prepare_id }));
      expect((await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).payment_status).toBe('PAID');

      const dup = await complete(base(order.id, { action: 1, merchant_prepare_id: prep.body.merchant_prepare_id })).expect(200);
      expect(dup.body.error).toBe(-4);
    });

    it("noto'g'ri imzo -1, noto'g'ri summa -2 (summa so'mda, tiyinda emas)", async () => {
      const { order } = await placeOrder('CLICK');
      const bad = await t.http().post('/api/v1/payments/click/prepare').type('form').send({ ...base(order.id), sign_string: 'x' }).expect(200);
      expect(bad.body.error).toBe(-1);
      expect((await prepare(base(order.id, { amount: '11500000' }))).body.error).toBe(-2);
      expect(await t.prisma.orderPayment.count()).toBe(0);
    });

    it("Prepare'dan keyin bekor qilingan buyurtma Complete bilan to'langan bo'lib qolmaydi (-9)", async () => {
      const { order, user } = await placeOrder('CLICK', 5);
      const prep = await prepare(base(order.id));
      await t.http().post(`/api/v1/orders/${order.id}/cancel`).set('Authorization', `Bearer ${user.access_token}`).expect(201);
      const done = await complete(base(order.id, { action: 1, merchant_prepare_id: prep.body.merchant_prepare_id })).expect(200);
      expect(done.body.error).toBe(-9);
      expect(await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toEqual(expect.objectContaining({ status: 'CANCELLED', payment_status: 'PENDING' }));
      expect((await t.prisma.orderPayment.findFirstOrThrow()).status).toBe('PENDING');
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(5);
    });

    it("Complete va xaridor bekor qilishi bir vaqtda kelsa: yo to'langan, yo bekor — ikkalasi emas", async () => {
      for (let round = 0; round < 5; round++) {
        await resetDatabase(t.prisma);
        t.sent.length = 0;
        const { order, user } = await placeOrder('CLICK', 5);
        const prep = await prepare(base(order.id));
        const [done] = await Promise.all([
          complete(base(order.id, { action: 1, merchant_prepare_id: prep.body.merchant_prepare_id })),
          t.http().post(`/api/v1/orders/${order.id}/cancel`).set('Authorization', `Bearer ${user.access_token}`),
        ]);
        const fresh = await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
        const payment = await t.prisma.orderPayment.findFirstOrThrow();
        const stock = (await t.prisma.inventory.findFirst())!.stock_quantity;
        if (fresh.status === 'CANCELLED') {
          expect([done.body.error, fresh.payment_status, payment.status, stock]).toEqual([-9, 'PENDING', 'PENDING', 5]);
        } else {
          expect([done.body.error, fresh.status, fresh.payment_status, payment.status, stock]).toEqual([0, 'CONFIRMED', 'PAID', 'PAID', 4]);
        }
      }
    });

    it("boshqa click_trans_id bilan takror to'lov ikkinchi marta yozilmaydi (-4)", async () => {
      const { order } = await placeOrder('CLICK');
      const first = await prepare(base(order.id));
      const second = await prepare(base(order.id, { click_trans_id: 556 }));
      expect((await complete(base(order.id, { action: 1, merchant_prepare_id: first.body.merchant_prepare_id }))).body.error).toBe(0);
      const dup = await complete(base(order.id, { click_trans_id: 556, action: 1, merchant_prepare_id: second.body.merchant_prepare_id }));
      expect(dup.body.error).toBe(-4);
      expect(await t.prisma.orderPayment.count({ where: { status: 'PAID' } })).toBe(1);
      expect(await t.prisma.orderTracking.count({ where: { order_id: order.id, status: 'CONFIRMED' } })).toBe(1);
    });

    it("kechikkan Complete: muddati o'tib bekor bo'lgan buyurtmaga kelgan to'lov rad etiladi (-9)", async () => {
      const { order } = await placeOrder('CLICK', 5);
      const prep = await prepare(base(order.id));
      // Xaridor Click oynasini yopdi; 25 soatdan keyin buyurtma muddati o'tdi.
      await t.prisma.order.update({ where: { id: order.id }, data: { createdAt: new Date(Date.now() - 25 * 3600_000) } });
      await t.prisma.orderPayment.updateMany({ data: { createdAt: new Date(Date.now() - 2 * 3600_000) } });
      const { OrderService } = await import('../../src/order/order.service');
      expect(await t.app.get(OrderService).expireUnpaidOrders()).toBe(1);
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(5);

      const late = await complete(base(order.id, { action: 1, merchant_prepare_id: prep.body.merchant_prepare_id })).expect(200);
      expect(late.body.error).toBe(-9);
      expect(await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toEqual(expect.objectContaining({ status: 'CANCELLED', payment_status: 'PENDING' }));
      expect((await t.prisma.inventory.findFirst())!.stock_quantity).toBe(5);
      // Bekor bo'lgan buyurtma uchun yangi Prepare ham ochilmaydi.
      expect((await prepare(base(order.id, { click_trans_id: 777 }))).body.error).toBe(-9);
    });

    it("boshqa service_id yoki boshqa buyurtma imzosi bilan kelgan so'rov rad etiladi", async () => {
      const { order } = await placeOrder('CLICK');
      expect((await prepare(base(order.id, { service_id: '9999' }))).body.error).toBe(-8);
      // Imzo boshqa buyurtma (merchant_trans_id) uchun hisoblangan — tanani almashtirib bo'lmaydi.
      const forged = base(order.id);
      const res = await t.http().post('/api/v1/payments/click/prepare').type('form').send({ ...forged, sign_string: clickSign({ ...forged, merchant_trans_id: '999' }, false) });
      expect(res.body.error).toBe(-1);
      expect(await t.prisma.orderPayment.count()).toBe(0);
    });

    it("bunday raqamli buyurtma (-5) va Prepare (-6) bo'lishi mumkin emas: int4'dan katta, kasr, harf", async () => {
      for (const id of ['2147483648', '99999999999999999999', '1.5', 'abc']) {
        const prep = await prepare({ ...base(1), merchant_trans_id: id }).expect(200);
        expect([id, prep.body.error]).toEqual([id, -5]);
        const done = await complete(base(1, { action: 1, merchant_prepare_id: id })).expect(200);
        expect([id, done.body.error]).toEqual([id, -6]);
      }
    });

    it('Click xato bilan yakunlasa tranzaksiya yopiladi, buyurtma ochiq qoladi', async () => {
      const { order } = await placeOrder('CLICK');
      const prep = await prepare(base(order.id));
      const failed = await complete(base(order.id, { action: 1, error: -5017, merchant_prepare_id: prep.body.merchant_prepare_id }));
      expect(failed.body.error).toBe(-9);
      const fresh = await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(fresh).toEqual(expect.objectContaining({ status: 'PENDING', payment_status: 'PENDING' }));
    });

    // Click SHOP API qaytarilgan pul haqida xabar bermaydi: super admin kabinetda qaytargach, shu yerda belgilaydi.
    describe("pul qaytarilganini belgilash (faqat super admin)", () => {
      async function paidOrder() {
        const { order, user } = await placeOrder('CLICK', 5);
        const prep = await prepare(base(order.id));
        const done = base(order.id, { action: 1, merchant_prepare_id: prep.body.merchant_prepare_id });
        expect((await complete(done)).body.error).toBe(0);
        return { id: order.id as number, user, done };
      }
      const refund = (id: number, token: string, body: object = { note: 'Click qaytarish 778899' }) =>
        t.http().post(`/api/v1/admin/orders/${id}/click-refund`).set('Authorization', `Bearer ${token}`).send(body);
      const move = (id: number, token: string, status: string) =>
        t.http().patch(`/api/v1/admin/orders/${id}/status`).set('Authorization', `Bearer ${token}`).send({ status });
      const state = async (id: number) => {
        const order = await t.prisma.order.findUniqueOrThrow({ where: { id }, include: { payments: true } });
        return [order.status, order.payment_status, order.payments[0].status, (await t.prisma.inventory.findFirstOrThrow()).stock_quantity];
      };

      it('buyurtma yopiladi, zaxira bir marta qaytadi, kim belgilagani tarixda qoladi', async () => {
        const { id, user, done } = await paidOrder();
        const root = await loginAdmin(t);
        const admin = await t.prisma.admin.findFirstOrThrow();
        expect(await state(id)).toEqual(['CONFIRMED', 'PAID', 'PAID', 4]);

        const res = await refund(id, root).expect(201);
        expect(res.body).toEqual(expect.objectContaining({ status: 'CANCELLED', payment_status: 'REFUNDED', cancel_reason: 'Click orqali pul qaytarildi' }));
        const audit = res.body.tracking.at(-1).description;
        expect(audit).toContain(`#${admin.id}`);
        expect(audit).toContain('Click qaytarish 778899');
        expect(await state(id)).toEqual(['CANCELLED', 'REFUNDED', 'REFUNDED', 5]);

        await refund(id, root).expect(400);
        // Click eski Complete'ni qayta yuborsa ham buyurtma "tirilmaydi".
        expect((await complete(done)).body.error).toBe(-9);
        expect(await state(id)).toEqual(['CANCELLED', 'REFUNDED', 'REFUNDED', 5]);

        // Tushum hisobidan chiqadi; xaridor sababni ko'radi, xodim va ichki izohni — yo'q.
        const dashboard = await t.http().get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${root}`).expect(200);
        expect([dashboard.body.revenue_total, dashboard.body.paid_orders_total]).toEqual([0, 0]);
        const mine = await t.http().get(`/api/v1/orders/${id}`).set('Authorization', `Bearer ${user.access_token}`).expect(200);
        expect(JSON.stringify(mine.body)).not.toContain('778899');
      });

      it('ADMIN, MODERATOR va xaridor belgilay olmaydi; izoh majburiy', async () => {
        const { id, user } = await paidOrder();
        await refund(id, await loginAdmin(t, 'ADMIN', '+998909990002')).expect(403);
        await refund(id, await loginAdmin(t, 'MODERATOR', '+998909990003')).expect(403);
        await refund(id, user.access_token).expect(401);
        const root = await loginAdmin(t);
        for (const body of [{}, { note: '' }, { note: '     ' }]) await refund(id, root, body).expect(400);
        expect(await state(id)).toEqual(['CONFIRMED', 'PAID', 'PAID', 4]);
      });

      it("yo'ldagi buyurtma belgilanadi, yetkazilgani esa yo'q", async () => {
        const { id } = await paidOrder();
        const root = await loginAdmin(t);
        await move(id, root, 'SHIPPED').expect(200);
        await t.prisma.order.update({ where: { id }, data: { status: 'DELIVERED' } });
        await refund(id, root).expect(400);
        expect(await state(id)).toEqual(['DELIVERED', 'PAID', 'PAID', 4]);
        await t.prisma.order.update({ where: { id }, data: { status: 'SHIPPED' } });
        await refund(id, root).expect(201);
        expect(await state(id)).toEqual(['CANCELLED', 'REFUNDED', 'REFUNDED', 5]);
      });

      it("to'lanmagan Click buyurtmasi va Payme buyurtmasi bu yo'l bilan yopilmaydi", async () => {
        const root = await loginAdmin(t);
        const { order } = await placeOrder('CLICK');
        await refund(order.id, root).expect(400);
        await t.prisma.order.update({ where: { id: order.id }, data: { payment_method: 'PAYME', payment_status: 'PAID', status: 'CONFIRMED' } });
        await refund(order.id, root).expect(400);
        await refund(999999, root).expect(404);
        expect((await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).payment_status).toBe('PAID');
      });

      it("parallel belgilash va jo'natish: zaxira ko'pi bilan bir marta qaytadi", async () => {
        for (let round = 0; round < 5; round++) {
          await resetDatabase(t.prisma);
          t.sent.length = 0;
          const { id } = await paidOrder();
          const root = await loginAdmin(t);
          const [first, second, shipped] = await Promise.all([refund(id, root), refund(id, root), move(id, root, 'SHIPPED')]);
          const marked = [first, second].filter((r) => r.status === 201).length;
          expect(marked).toBeLessThanOrEqual(1);
          expect([first, second, shipped].every((r) => [200, 201, 400, 409].includes(r.status))).toBe(true);
          expect(await state(id)).toEqual(marked ? ['CANCELLED', 'REFUNDED', 'REFUNDED', 5] : ['SHIPPED', 'PAID', 'PAID', 4]);
        }
      });
    });
  });
});
