/**
 * API integration tests against a real, throwaway Postgres database.
 *
 * Runs only when TEST_ENV_FILE points at an env file for a disposable DB
 * (the schema is DROPPED and recreated):
 *
 *   TEST_ENV_FILE=/path/to/.env.test npm test
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';

const enabled = Boolean(process.env.TEST_ENV_FILE);
if (enabled) process.env.ENV_FILE = process.env.TEST_ENV_FILE;

describe.skipIf(!enabled)('API (integration)', () => {
    let request, app, models, sequelize, umzug, signUserToken, earliestDeliveryDate, createCsrfToken;
    let customer, other, admin, rose, tulip, address;
    let customerToken, otherToken, adminToken;

    // Browser-like credentials: session cookie + matching CSRF cookie/header
    let csrf;
    const auth = (token) => ({ Cookie: `bloom_session=${token}; bloom_csrf=${csrf}`, 'X-CSRF-Token': csrf });
    const csrfOnly = () => ({ Cookie: `bloom_csrf=${csrf}`, 'X-CSRF-Token': csrf });

    const deliveryDate = () => {
        const d = new Date(`${earliestDeliveryDate()}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() + 1);
        return d.toISOString().slice(0, 10);
    };

    beforeAll(async () => {
        request = (await import('supertest')).default;
        app = (await import('../app.js')).default;
        models = (await import('../models/index.js')).default;
        sequelize = models.sequelize;
        ({ umzug } = await import('../migrations/run.js'));
        ({ signUserToken } = await import('../middleware/auth.js'));
        ({ earliestDeliveryDate } = await import('../services/delivery.js'));
        ({ createCsrfToken } = await import('../middleware/csrf.js'));
        csrf = createCsrfToken();

        if (!/test/.test(process.env.PGDATABASE)) throw new Error('Refusing: PGDATABASE must contain "test"');
        await sequelize.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
        await umzug.up();

        [customer, other, admin] = await models.User.bulkCreate([
            { username: 'cust', email: 'cust@example.com', password: 'x', role: 'customer' },
            { username: 'other', email: 'other@example.com', password: 'x', role: 'customer' },
            { username: 'boss', email: 'boss@example.com', password: 'x', role: 'admin' },
        ]);
        [rose, tulip] = await models.Flower.bulkCreate([
            { name: 'Rose', price: 29.99, stock: 5, category: 'roses' },
            { name: 'Tulip', price: 10, stock: 2, category: 'tulips' },
        ]);
        address = await models.ShippingAddress.create({
            userId: customer.id, recipientName: 'R', recipientPhone: '012345678',
            street: 'St 1', commune: 'C', city: 'Chamkarmon', province: 'Phnom Penh', country: 'Cambodia',
        });
        customerToken = signUserToken(customer);
        otherToken = signUserToken(other);
        adminToken = signUserToken(admin);
    });

    afterAll(async () => {
        await sequelize?.close();
    });

    describe('auth guards', () => {
        const protectedRoutes = [
            ['get', '/api/cart'], ['post', '/api/cart'], ['get', '/api/orders'], ['post', '/api/orders'],
            ['get', '/api/shipping-addresses'], ['get', '/api/me/summary'],
            ['get', '/api/admin/orders'], ['post', '/api/admin/flowers'], ['get', '/api/admin/stats'],
        ];

        it.each(protectedRoutes)('%s %s → 401 without a session', async (method, url) => {
            const res = await request(app)[method](url).set(csrfOnly());
            expect(res.status).toBe(401);
        });

        it('returns 401 for an invalid token', async () => {
            const res = await request(app).get('/api/cart').set(auth('not-a-jwt'));
            expect(res.status).toBe(401);
        });

        it.each([['get', '/api/admin/orders'], ['post', '/api/admin/flowers'], ['delete', '/api/admin/flowers/1'],
            ['patch', '/api/admin/orders/1/payment-status']])('%s %s → 403 for a customer', async (method, url) => {
            const res = await request(app)[method](url).set(auth(customerToken)).send({});
            expect(res.status).toBe(403);
        });

        it('lets an admin through', async () => {
            const res = await request(app).get('/api/admin/flowers').set(auth(adminToken));
            expect(res.status).toBe(200);
        });
    });

    describe('cart', () => {
        it('merges repeat adds into one line and uses the DB price', async () => {
            await request(app).post('/api/cart').set(auth(customerToken)).send({ flowerId: rose.id, quantity: 1, price: 0.01 }).expect(200);
            const res = await request(app).post('/api/cart').set(auth(customerToken)).send({ flowerId: rose.id, quantity: 2 }).expect(200);
            expect(res.body.data.items).toHaveLength(1);
            expect(res.body.data.items[0].quantity).toBe(3);
            expect(res.body.data.summary.subtotal).toBe(89.97);
        });

        it('caps quantity at stock', async () => {
            const res = await request(app).patch(`/api/cart/${rose.id}`).set(auth(customerToken)).send({ quantity: 50 }).expect(200);
            expect(res.body.capped).toBe(true);
            expect(res.body.data.items[0].quantity).toBe(5);
            await request(app).patch(`/api/cart/${rose.id}`).set(auth(customerToken)).send({ quantity: 2 }).expect(200);
        });

        it('validates quantity range', async () => {
            await request(app).patch(`/api/cart/${rose.id}`).set(auth(customerToken)).send({ quantity: 0 }).expect(400);
            await request(app).patch(`/api/cart/${rose.id}`).set(auth(customerToken)).send({ quantity: 100 }).expect(400);
        });

        it('keeps carts per user', async () => {
            const res = await request(app).get('/api/cart').set(auth(otherToken)).expect(200);
            expect(res.body.data.items).toHaveLength(0);
        });

        it('removes a line', async () => {
            await request(app).post('/api/cart').set(auth(customerToken)).send({ flowerId: tulip.id, quantity: 1 }).expect(200);
            const res = await request(app).delete(`/api/cart/${tulip.id}`).set(auth(customerToken)).expect(200);
            expect(res.body.data.items.map((i) => i.flowerId)).toEqual([rose.id]);
        });
    });

    describe('orders', () => {
        let orderId;

        it("does not let a user order to someone else's address", async () => {
            const res = await request(app).post('/api/orders').set(auth(otherToken)).send({
                shippingAddressId: address.id, deliveryDate: deliveryDate(), deliverySlot: '15:00-18:00',
            });
            expect(res.status).toBe(400);
        });

        it('creates the order from the DB cart, priced on the server, and decrements stock', async () => {
            const res = await request(app).post('/api/orders').set(auth(customerToken)).send({
                shippingAddressId: address.id, deliveryDate: deliveryDate(), deliverySlot: '15:00-18:00',
                cardMessage: 'Happy birthday!', totalPrice: 1, cartItems: [{ flower: { id: rose.id, price: 0.01 }, quantity: 2 }],
            }).expect(201);
            orderId = res.body.orderId;

            const order = await models.Order.findByPk(orderId, { include: [models.OrderItem] });
            expect(Number(order.subtotal)).toBe(59.98);
            expect(Number(order.shippingFee)).toBe(5.99);
            expect(Number(order.tax)).toBe(4.8);
            expect(Number(order.total)).toBe(70.77);
            expect(order.orderStatus).toBe('placed');
            expect(order.paymentStatus).toBe('pending');
            expect(order.addressSnapshot.city).toBe('Chamkarmon');
            expect(order.OrderItems[0].flowerName).toBe('Rose');

            await rose.reload();
            expect(rose.stock).toBe(3);
            expect(await models.Cart.count({ where: { userId: customer.id } })).toBe(0);
        });

        it('refuses to oversell', async () => {
            await models.Cart.create({ userId: customer.id, flowerId: tulip.id, quantity: 2, unit_price: 10 });
            await tulip.update({ stock: 1 });
            const res = await request(app).post('/api/orders').set(auth(customerToken)).send({
                fulfillmentMethod: 'pickup', deliveryDate: deliveryDate(), deliverySlot: '15:00-18:00',
            });
            expect(res.status).toBe(409);
            await tulip.reload();
            expect(tulip.stock).toBe(1);
            expect(await models.Order.count()).toBe(1);
            await models.Cart.destroy({ where: { userId: customer.id } });
        });

        it('hides other users\' orders', async () => {
            await request(app).get(`/api/orders/${orderId}`).set(auth(otherToken)).expect(404);
        });

        it('marking paid confirms the order and counts as revenue', async () => {
            const res = await request(app).patch(`/api/admin/orders/${orderId}/payment-status`).set(auth(adminToken))
                .send({ paymentStatus: 'completed' }).expect(200);
            expect(res.body.data.orderStatus).toBe('confirmed');
            expect(res.body.data.paidAt).toBeTruthy();

            const stats = await request(app).get('/api/admin/stats?range=7d').set(auth(adminToken)).expect(200);
            expect(stats.body.data.kpis.revenue.value).toBe(70.77);
            expect(stats.body.data.kpis.orders.value).toBe(1);
            expect(stats.body.data.kpis.revenue.change).toBeNull();
        });

        it('cancelling restores stock and cannot be undone', async () => {
            await request(app).patch(`/api/admin/orders/${orderId}/status`).set(auth(adminToken)).send({ status: 'cancelled' }).expect(200);
            await rose.reload();
            expect(rose.stock).toBe(5);
            await request(app).patch(`/api/admin/orders/${orderId}/status`).set(auth(adminToken)).send({ status: 'preparing' }).expect(409);
        });

        it('shows cancelled orders to the customer', async () => {
            const res = await request(app).get('/api/orders').set(auth(customerToken)).expect(200);
            expect(res.body.data[0].orderStatus).toBe('cancelled');
        });
    });

    describe('admin flowers', () => {
        it('validates input', async () => {
            const res = await request(app).post('/api/admin/flowers').set(auth(adminToken))
                .send({ name: 'X', price: -1, stock: 1.5, category: 'cacti' });
            expect(res.status).toBe(400);
            expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(['price', 'stock', 'category']));
        });

        it('archives instead of deleting, hiding the flower from the shop', async () => {
            await request(app).delete(`/api/admin/flowers/${tulip.id}`).set(auth(adminToken)).expect(200);
            await request(app).get(`/api/flowers/${tulip.id}`).expect(404);
            const all = await request(app).get('/api/admin/flowers').set(auth(adminToken)).expect(200);
            expect(all.body.data.find((f) => f.id === tulip.id).isActive).toBe(false);
        });
    });

    describe('session cookie and CSRF', () => {
        const password = 'cookie-pass-123';
        const email = 'cookie@example.com';

        it('register sets an httpOnly session cookie and returns no token', async () => {
            const res = await request(app).post('/api/auth/register').set(csrfOnly())
                .send({ username: 'cookieuser', email, password, phone: '012 345 678' }).expect(201);
            expect(res.body.token).toBeUndefined();
            expect(res.body.user).toMatchObject({ email, role: 'customer' });
            const cookie = res.headers['set-cookie'].find((c) => c.startsWith('bloom_session='));
            expect(cookie).toMatch(/HttpOnly/);
            expect(cookie).toMatch(/SameSite=Lax/);
            expect(cookie).toMatch(/Path=\//);
            expect(cookie).toMatch(/Max-Age=86400/);
        });

        it('login + /me work through the cookie (agent keeps cookies like a browser)', async () => {
            const agent = request.agent(app);
            const { body } = await agent.get('/api/auth/csrf').expect(200);
            await agent.post('/api/auth/login').set('X-CSRF-Token', body.csrfToken).send({ email, password }).expect(200);
            const me = await agent.get('/api/auth/me').expect(200);
            expect(me.body.user.email).toBe(email);

            // A state-changing request without the CSRF header is refused, even with a valid session
            const noHeader = await agent.post('/api/cart').send({ flowerId: rose.id, quantity: 1 });
            expect(noHeader.status).toBe(403);
            expect(noHeader.body.error).toBe('CSRF_INVALID');
            // ...and so is a forged (unsigned) token
            await agent.post('/api/cart').set('X-CSRF-Token', 'forged.token').send({ flowerId: rose.id, quantity: 1 }).expect(403);

            const out = await agent.post('/api/auth/logout').set('X-CSRF-Token', body.csrfToken).expect(200);
            expect(out.headers['set-cookie'].join(';')).toMatch(/bloom_session=;/);
            await agent.get('/api/auth/me').expect(401);
        });

        it('ignores an Authorization header (cookie only)', async () => {
            await request(app).get('/api/cart').set('Authorization', `Bearer ${customerToken}`).expect(401);
        });
    });

    describe('password reset', () => {
        let hashToken, createResetToken;
        const email = 'reset@example.com';

        beforeAll(async () => {
            ({ hashToken, createResetToken } = await import('../services/passwordReset.js'));
            await request(app).post('/api/auth/register').set(csrfOnly())
                .send({ username: 'resetuser', email, password: 'old-password-1', phone: '012 000 111' }).expect(201);
        });

        const lastEmailTo = async (to) => (await models.EmailOutbox.findOne({ where: { to }, order: [['id', 'DESC']] }))?.get();

        it('answers the same for known and unknown emails', async () => {
            const known = await request(app).post('/api/auth/forgot-password').set(csrfOnly()).send({ email }).expect(200);
            const unknown = await request(app).post('/api/auth/forgot-password').set(csrfOnly()).send({ email: 'nobody@example.com' }).expect(200);
            expect(known.body.message).toBe(unknown.body.message);
            await vi.waitFor(async () => expect(await lastEmailTo(email)).toBeTruthy());
            expect(await lastEmailTo('nobody@example.com')).toBeUndefined();
        });

        it('resets with the emailed link once, stores only a hash, and the link cannot be reused', async () => {
            const message = await lastEmailTo(email);
            const token = /reset-password\?token=([\w-]+)/.exec(message.text)[1];
            expect(await models.PasswordResetToken.count({ where: { tokenHash: hashToken(token) } })).toBe(1);
            expect(await models.PasswordResetToken.count({ where: { tokenHash: token } })).toBe(0);

            await request(app).post('/api/auth/reset-password').set(csrfOnly()).send({ token, password: 'short' }).expect(400);
            await request(app).post('/api/auth/reset-password').set(csrfOnly()).send({ token, password: 'new-password-1' }).expect(200);
            await request(app).post('/api/auth/login').set(csrfOnly()).send({ email, password: 'new-password-1' }).expect(200);
            await request(app).post('/api/auth/login').set(csrfOnly()).send({ email, password: 'old-password-1' }).expect(401);

            const reuse = await request(app).post('/api/auth/reset-password').set(csrfOnly()).send({ token, password: 'another-pass-1' }).expect(400);
            expect(reuse.body.code).toBe('TOKEN_INVALID');
        });

        it('rejects an expired link and invalidates other open links after a reset', async () => {
            const user = await models.User.findOne({ where: { email } });
            const expired = await createResetToken(user.id, { now: new Date(Date.now() - 31 * 60 * 1000) });
            const res = await request(app).post('/api/auth/reset-password').set(csrfOnly()).send({ token: expired, password: 'new-password-2' }).expect(400);
            expect(res.body.code).toBe('TOKEN_EXPIRED');

            const first = await createResetToken(user.id);
            const second = await createResetToken(user.id);
            await request(app).post('/api/auth/reset-password').set(csrfOnly()).send({ token: first, password: 'new-password-3' }).expect(200);
            const other = await request(app).post('/api/auth/reset-password').set(csrfOnly()).send({ token: second, password: 'new-password-4' }).expect(400);
            expect(other.body.code).toBe('TOKEN_INVALID');
        });

        it('tells Google-only accounts to sign in with Google', async () => {
            await models.User.create({ username: 'googler', email: 'googler@example.com', password: null, googleId: 'g-123' });
            await request(app).post('/api/auth/forgot-password').set(csrfOnly()).send({ email: 'googler@example.com' }).expect(200);
            await vi.waitFor(async () => expect((await lastEmailTo('googler@example.com'))?.text).toMatch(/Google/));
            expect((await lastEmailTo('googler@example.com')).text).not.toMatch(/reset-password\?token/);
        });
    });

    describe('order emails and customer cancellation', () => {
        let lily;
        const placeOrder = async (token) => {
            await request(app).post('/api/cart').set(auth(token)).send({ flowerId: lily.id, quantity: 2 }).expect(200);
            const res = await request(app).post('/api/orders').set(auth(token))
                .send({ fulfillmentMethod: 'pickup', deliveryDate: deliveryDate(), deliverySlot: '15:00-18:00' }).expect(201);
            return res.body.orderId;
        };
        const mailsTo = async (to) => (await models.EmailOutbox.findAll({ where: { to }, order: [['id', 'ASC']] })).map((r) => r.get());

        beforeAll(async () => {
            lily = await models.Flower.create({ name: 'Lily', price: 20, stock: 10, category: 'lilies' });
        });

        it('emails "order received" and lets the customer cancel while unpaid (stock restored)', async () => {
            const orderId = await placeOrder(customerToken);
            await lily.reload();
            expect(lily.stock).toBe(8);
            expect((await mailsTo('cust@example.com')).some((m) => /received/.test(m.subject))).toBe(true);

            await request(app).post(`/api/orders/${orderId}/cancel`).set(auth(otherToken)).expect(404);
            const res = await request(app).post(`/api/orders/${orderId}/cancel`).set(auth(customerToken)).expect(200);
            expect(res.body.data).toMatchObject({ orderStatus: 'cancelled', cancelledBy: 'customer' });
            await lily.reload();
            expect(lily.stock).toBe(10);
            expect((await mailsTo('cust@example.com')).some((m) => /cancelled/i.test(m.subject))).toBe(true);
            await request(app).post(`/api/orders/${orderId}/cancel`).set(auth(customerToken)).expect(409);
        });

        it('refuses customer cancellation once paid; admin can cancel with a reason that is emailed', async () => {
            const orderId = await placeOrder(customerToken);
            await request(app).patch(`/api/admin/orders/${orderId}/payment-status`).set(auth(adminToken)).send({ paymentStatus: 'completed' }).expect(200);
            expect((await mailsTo('cust@example.com')).some((m) => /payment confirmed/i.test(m.subject))).toBe(true);

            const refused = await request(app).post(`/api/orders/${orderId}/cancel`).set(auth(customerToken));
            expect(refused.status).toBe(409);

            await request(app).patch(`/api/admin/orders/${orderId}/status`).set(auth(adminToken))
                .send({ status: 'cancelled', reason: 'Flowers unavailable this week' }).expect(200);
            const order = await models.Order.findByPk(orderId);
            expect(order).toMatchObject({ cancelledBy: 'admin', cancelReason: 'Flowers unavailable this week' });
            expect((await mailsTo('cust@example.com')).some((m) => m.text.includes('Flowers unavailable this week'))).toBe(true);
        });

        it('rolls the email back together with the order when saving the order fails', async () => {
            await request(app).post('/api/cart').set(auth(customerToken)).send({ flowerId: lily.id, quantity: 1 }).expect(200);
            const ordersBefore = await models.Order.count();
            const emailsBefore = await models.EmailOutbox.count();
            const stockBefore = (await lily.reload()).stock;

            // Fail the very last step of order creation (clearing the cart), after the email was queued
            const spy = vi.spyOn(models.Cart, 'destroy').mockRejectedValueOnce(new Error('disk full'));
            const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
            await request(app).post('/api/orders').set(auth(customerToken))
                .send({ fulfillmentMethod: 'pickup', deliveryDate: deliveryDate(), deliverySlot: '15:00-18:00' }).expect(500);
            spy.mockRestore();
            errorLog.mockRestore();

            expect(await models.Order.count()).toBe(ordersBefore);
            expect(await models.EmailOutbox.count()).toBe(emailsBefore);
            expect((await lily.reload()).stock).toBe(stockBefore);
            await models.Cart.destroy({ where: { userId: customer.id } });
        });
    });

    describe('email outbox worker', () => {
        let processOutbox, MAX_ATTEMPTS;
        const MIN = 60_000;

        beforeAll(async () => {
            ({ processOutbox, MAX_ATTEMPTS } = await import('../services/email/outbox.js'));
        });
        beforeEach(async () => {
            await models.EmailOutbox.destroy({ where: {} });
        });

        const queueOne = (subject = 'Hello', nextAttemptAt = new Date()) =>
            models.EmailOutbox.create({ to: 'someone@example.com', subject, html: '<p>x</p>', text: 'x', nextAttemptAt });

        it('sends due emails through the driver and marks them sent', async () => {
            const row = await queueOne();
            const sent = [];
            const result = await processOutbox({ driver: { send: async (m) => { sent.push(m); } } });
            expect(result).toEqual({ sent: 1, retried: 0, failed: 0 });
            expect(sent[0]).toMatchObject({ to: 'someone@example.com', subject: 'Hello', text: 'x' });
            await row.reload();
            expect(row.status).toBe('sent');
            expect(row.attempts).toBe(1);
            expect(row.sentAt).toBeTruthy();
        });

        it('retries with backoff 1m, 5m, 30m, 2h and marks the email failed after 5 attempts', async () => {
            const t0 = new Date('2026-12-01T00:00:00Z');
            const row = await queueOne('Flaky', t0);
            const failing = { send: async () => { throw new Error('SMTP 421 try later'); } };
            const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});

            let now = t0;
            const expectedDelays = [1 * MIN, 5 * MIN, 30 * MIN, 120 * MIN];
            for (const [i, delay] of expectedDelays.entries()) {
                await processOutbox({ now, driver: failing });
                await row.reload();
                expect(row.attempts).toBe(i + 1);
                expect(row.status).toBe('pending');
                expect(row.lastError).toMatch(/421/);
                expect(row.nextAttemptAt.getTime() - now.getTime()).toBe(delay);

                // Not retried before it is due
                const early = await processOutbox({ now: new Date(row.nextAttemptAt.getTime() - 1000), driver: failing });
                expect(early).toEqual({ sent: 0, retried: 0, failed: 0 });
                now = row.nextAttemptAt;
            }

            const last = await processOutbox({ now, driver: failing });
            expect(last.failed).toBe(1);
            await row.reload();
            expect(row.attempts).toBe(MAX_ATTEMPTS);
            expect(row.status).toBe('failed');
            errorLog.mockRestore();
        });

        it('two workers running at the same time never send the same email twice', async () => {
            const rows = await Promise.all(Array.from({ length: 8 }, (_, i) => queueOne(`Mail ${i}`)));
            const sentIds = [];
            const slowDriver = { send: async (m) => { sentIds.push(m.subject); await new Promise((r) => setTimeout(r, 40)); } };

            const [a, b] = await Promise.all([
                processOutbox({ limit: 5, driver: slowDriver }),
                processOutbox({ limit: 5, driver: slowDriver }),
            ]);
            await processOutbox({ driver: slowDriver }); // pick up anything left

            expect(a.sent + b.sent).toBeGreaterThan(0);
            expect(sentIds).toHaveLength(rows.length);
            expect(new Set(sentIds).size).toBe(rows.length);
            expect(await models.EmailOutbox.count({ where: { status: 'sent' } })).toBe(rows.length);
        });

        it('admin sees failed emails and can retry them', async () => {
            const failed = await models.EmailOutbox.create({
                to: 'x@example.com', subject: 'Order received', html: 'h', text: 't',
                status: 'failed', attempts: 5, lastError: 'SMTP down', nextAttemptAt: new Date(),
            });
            const list = await request(app).get('/api/admin/emails').set(auth(adminToken)).expect(200);
            expect(list.body.data.failed).toBe(1);
            expect(list.body.data.failedEmails[0]).toMatchObject({ id: failed.id, subject: 'Order received', lastError: 'SMTP down' });
            expect(list.body.data.failedEmails[0].html).toBeUndefined();

            await request(app).get('/api/admin/emails').set(auth(customerToken)).expect(403);
            await request(app).post(`/api/admin/emails/${failed.id}/retry`).set(auth(adminToken)).expect(200);
            await failed.reload();
            expect(failed).toMatchObject({ status: 'pending', attempts: 0 });
            await request(app).post(`/api/admin/emails/${failed.id}/retry`).set(auth(adminToken)).expect(404);
        });
    });

    describe('image uploads and storage', () => {
        let sharp, fs, path, UPLOAD_DIR, migrateImages;
        const uploaded = [];

        beforeAll(async () => {
            sharp = (await import('sharp')).default;
            fs = await import('fs/promises');
            path = await import('path');
            ({ UPLOAD_DIR } = await import('../services/storage/drivers/local.js'));
            ({ migrateImages } = await import('../scripts/migrateImages.js'));
        });

        afterAll(async () => {
            for (const name of uploaded) await fs?.rm(path.join(UPLOAD_DIR, name), { force: true });
        });

        const upload = (buffer, filename) => request(app).post('/api/admin/uploads').set(auth(adminToken)).attach('image', buffer, filename);
        const keyOf = (url) => url.split('/uploads/')[1];

        it('accepts a real image, stores it as WebP under a random name (local driver)', async () => {
            const png = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#2f6343' } }).png().toBuffer();
            const res = await upload(png, 'my holiday photo.png').expect(201);
            const key = keyOf(res.body.data.url);
            uploaded.push(key);
            expect(key).toMatch(/^\d+-[0-9a-f]{16}\.webp$/);
            const meta = await sharp(await fs.readFile(path.join(UPLOAD_DIR, key))).metadata();
            expect(meta).toMatchObject({ format: 'webp', width: 1600 });
            // The upload is served statically with a policy that lets the front end display it
            const served = await request(app).get(res.body.data.url).expect(200);
            expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin');
            // ...while API responses keep the strict default
            const api = await request(app).get('/api/store/config').expect(200);
            expect(api.headers['cross-origin-resource-policy']).toBe('same-origin');
        });

        it('rejects a renamed non-image file and requires admin + CSRF', async () => {
            const res = await upload(Buffer.from('#!/bin/sh\necho pwned'), 'flowers.jpg');
            expect(res.status).toBe(400);
            expect(res.body.message).toMatch(/not a JPEG, PNG or WebP/);
            await request(app).post('/api/admin/uploads').set(auth(customerToken)).attach('image', Buffer.from('x'), 'a.png').expect(403);
            await request(app).post('/api/admin/uploads').set('Cookie', `bloom_session=${adminToken}`).attach('image', Buffer.from('x'), 'a.png').expect(403);
        });

        it('removes the old file when a product image is replaced (unless an order still shows it)', async () => {
            const make = async (color) => (await upload(await sharp({ create: { width: 10, height: 10, channels: 3, background: color } }).png().toBuffer(), 'p.png').expect(201)).body.data.url;
            const first = await make('#ff0000');
            const second = await make('#00ff00');
            uploaded.push(keyOf(first), keyOf(second));
            const flower = await models.Flower.create({ name: 'Peony', price: 30, stock: 3, category: 'mixed', image: first });
            const body = { name: 'Peony', price: 30, stock: 3, category: 'mixed', image: second };

            await request(app).put(`/api/admin/flowers/${flower.id}`).set(auth(adminToken)).send(body).expect(200);
            await vi.waitFor(async () => expect(await fs.access(path.join(UPLOAD_DIR, keyOf(first))).then(() => true, () => false)).toBe(false));

            // An image referenced by an order item is kept for order history
            await models.OrderItem.create({ orderId: null, flowerId: flower.id, flowerName: 'Peony', flowerImage: second, quantity: 1, unitPrice: 30, totalPrice: 30 });
            await request(app).put(`/api/admin/flowers/${flower.id}`).set(auth(adminToken)).send({ ...body, image: null }).expect(200);
            await new Promise((r) => setTimeout(r, 200));
            await fs.access(path.join(UPLOAD_DIR, keyOf(second)));
        });

        it('images:migrate copies local uploads to the bucket and rewrites URLs (dry run changes nothing)', async () => {
            const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#0000ff' } }).png().toBuffer();
            const url = (await upload(png, 'm.png').expect(201)).body.data.url;
            uploaded.push(keyOf(url));
            const flower = await models.Flower.create({ name: 'Iris', price: 15, stock: 2, category: 'mixed', image: url });
            await models.Flower.create({ name: 'Ghost', price: 15, stock: 2, category: 'mixed', image: '/uploads/does-not-exist.webp' });

            const bucket = new Map();
            const target = { saveAs: async (key, buffer) => { bucket.set(`flowers/${key}`, buffer); return { key, url: `https://cdn.example.com/flowers/${key}` }; } };
            const log = () => {};

            const dry = await migrateImages({ dryRun: true, target, log });
            expect(dry.missing).toEqual(['/uploads/does-not-exist.webp']);
            expect(bucket.size).toBe(0);
            expect((await flower.reload()).image).toBe(url);

            const real = await migrateImages({ target, log });
            expect(real.copied).toBeGreaterThanOrEqual(1);
            expect((await flower.reload()).image).toBe(`https://cdn.example.com/flowers/${keyOf(url)}`);
            expect(bucket.has(`flowers/${keyOf(url)}`)).toBe(true);

            const again = await migrateImages({ target, log });
            expect(again.copied).toBe(0); // re-running is safe
        });
    });

    describe('abandoned upload cleanup', () => {
        let cleanupUploads;
        const HOUR = 3600 * 1000;
        const log = () => {};

        beforeAll(async () => {
            ({ cleanupUploads } = await import('../scripts/cleanupUploads.js'));
            await models.Upload.destroy({ where: {} });
        });

        /** In-memory storage driver that records removals. */
        const fakeDriver = () => {
            const removed = [];
            return { removed, driver: { name: 'local', remove: async (key) => { removed.push(key); } } };
        };
        const makeUpload = (name, hoursAgo, status = 'pending') => models.Upload.create({
            key: `${name}.webp`, url: `/uploads/${name}.webp`, driver: 'local', status,
            createdAt: new Date(Date.now() - hoursAgo * HOUR),
        });

        it('upload route records "pending"; saving a flower marks it "attached"', async () => {
            const sharp = (await import('sharp')).default;
            const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#123456' } }).png().toBuffer();
            const res = await request(app).post('/api/admin/uploads').set(auth(adminToken)).attach('image', png, 'x.png').expect(201);
            const url = res.body.data.url;
            expect((await models.Upload.findOne({ where: { url } })).status).toBe('pending');

            await request(app).post('/api/admin/flowers').set(auth(adminToken))
                .send({ name: 'Ranunculus', price: 20, stock: 4, category: 'mixed', image: url }).expect(201);
            const row = await models.Upload.findOne({ where: { url } });
            expect(row.status).toBe('attached');
            expect(row.attachedAt).toBeTruthy();
            const fs = await import('fs/promises');
            const { UPLOAD_DIR } = await import('../services/storage/drivers/local.js');
            await fs.rm(`${UPLOAD_DIR}/${url.split('/uploads/')[1]}`, { force: true });
        });

        it('--dry-run deletes nothing', async () => {
            await makeUpload('stale-dry', 48);
            const { removed, driver } = fakeDriver();
            const result = await cleanupUploads({ dryRun: true, olderThanMs: 24 * HOUR, getDriver: () => driver, log });
            expect(result.removed).toContain('/uploads/stale-dry.webp');
            expect(removed).toEqual([]);
            expect(await models.Upload.count({ where: { url: '/uploads/stale-dry.webp' } })).toBe(1);
        });

        it('removes old pending uploads through the storage driver, keeps recent, attached and order-referenced ones', async () => {
            await makeUpload('fresh', 2);
            await makeUpload('attached-old', 72, 'attached');
            await makeUpload('order-old', 72);
            await models.OrderItem.create({ orderId: null, flowerId: null, flowerName: 'History', flowerImage: '/uploads/order-old.webp', quantity: 1, unitPrice: 1, totalPrice: 1 });

            const { removed, driver } = fakeDriver();
            const result = await cleanupUploads({ olderThanMs: 24 * HOUR, getDriver: () => driver, log });

            expect(removed).toEqual(['stale-dry.webp']);
            expect(await models.Upload.count({ where: { url: '/uploads/stale-dry.webp' } })).toBe(0);
            expect(result.kept).toEqual(['/uploads/order-old.webp']);
            expect((await models.Upload.findOne({ where: { url: '/uploads/order-old.webp' } })).status).toBe('attached');
            expect(await models.Upload.count({ where: { url: '/uploads/fresh.webp' } })).toBe(1);
            expect(await models.Upload.count({ where: { url: '/uploads/attached-old.webp' } })).toBe(1);
        });

        it('uses the driver each file was stored with (local and s3)', async () => {
            await models.Upload.create({ key: 'flowers/a.webp', url: 'https://cdn.example.com/flowers/a.webp', driver: 's3', createdAt: new Date(Date.now() - 48 * HOUR) });
            await makeUpload('b-local', 48);
            const calls = [];
            const getDriver = (name) => ({ name, remove: async (key) => { calls.push(`${name}:${key}`); } });
            await cleanupUploads({ olderThanMs: 24 * HOUR, getDriver, log });
            expect(calls.sort()).toEqual(['local:b-local.webp', 's3:flowers/a.webp']);
        });
    });

    describe('ending old sessions (tokenVersion)', () => {
        /** A browser-like client: keeps cookies and sends the CSRF header. */
        async function device(email, password) {
            const agent = request.agent(app);
            const { body } = await agent.get('/api/auth/csrf').expect(200);
            const csrfHeader = { 'X-CSRF-Token': body.csrfToken };
            if (email) await agent.post('/api/auth/login').set(csrfHeader).send({ email, password }).expect(200);
            return { agent, csrfHeader };
        }
        async function newUser(name) {
            const { agent, csrfHeader } = await device();
            const email = `${name}@example.com`;
            await agent.post('/api/auth/register').set(csrfHeader)
                .send({ username: name, email, password: 'original-pass-1', phone: '012 222 333' }).expect(201);
            return { email, password: 'original-pass-1', agent, csrfHeader };
        }

        it('a password reset logs out every existing session', async () => {
            const { createResetToken } = await import('../services/passwordReset.js');
            const user = await newUser('revoke_reset');
            const laptop = await device(user.email, user.password);
            await laptop.agent.get('/api/auth/me').expect(200);

            const dbUser = await models.User.findOne({ where: { email: user.email } });
            const token = await createResetToken(dbUser.id);
            await request(app).post('/api/auth/reset-password').set(csrfOnly()).send({ token, password: 'after-reset-pass-1' }).expect(200);

            const old = await user.agent.get('/api/auth/me').expect(401);
            expect(old.body.error).toBe('SESSION_REVOKED');
            await laptop.agent.get('/api/auth/me').expect(401);
            await device(user.email, 'after-reset-pass-1'); // signing in again works
        });

        it('changing the password keeps this device signed in and logs out the others', async () => {
            const user = await newUser('revoke_change');
            const phone = await device(user.email, user.password);

            await user.agent.post('/api/auth/change-password').set(user.csrfHeader)
                .send({ currentPassword: 'wrong-pass', newPassword: 'changed-pass-1' }).expect(400);
            await user.agent.post('/api/auth/change-password').set(user.csrfHeader)
                .send({ currentPassword: user.password, newPassword: 'short' }).expect(400);

            const res = await user.agent.post('/api/auth/change-password').set(user.csrfHeader)
                .send({ currentPassword: user.password, newPassword: 'changed-pass-1' }).expect(200);
            expect(res.headers['set-cookie'].some((c) => c.startsWith('bloom_session=') && !c.startsWith('bloom_session=;'))).toBe(true);

            await user.agent.get('/api/auth/me').expect(200); // fresh cookie on this device
            const other = await phone.agent.get('/api/auth/me').expect(401);
            expect(other.body.error).toBe('SESSION_REVOKED');
            await request(app).post('/api/auth/login').set(csrfOnly()).send({ email: user.email, password: user.password }).expect(401);
        });

        it('"log out of all devices" ends every session including this one', async () => {
            const user = await newUser('revoke_all');
            const tablet = await device(user.email, user.password);
            await user.agent.post('/api/auth/logout-all').set(user.csrfHeader).expect(200);
            await user.agent.get('/api/auth/me').expect(401);
            await tablet.agent.get('/api/auth/me').expect(401);
            await device(user.email, user.password); // can sign in again
        });

        it('a role change ends the sessions of that user', async () => {
            const user = await newUser('revoke_role');
            const dbUser = await models.User.findOne({ where: { email: user.email } });
            await dbUser.update({ role: 'admin' });
            await user.agent.get('/api/auth/me').expect(401);
            await dbUser.update({ role: 'customer' });
        });

        it('tokens issued before tokenVersion existed (no tv claim) still work for version 0', async () => {
            const jwt = (await import('jsonwebtoken')).default;
            const legacy = jwt.sign({ userId: other.id, email: other.email, role: other.role }, process.env.JWT_USER_SECRET, { expiresIn: '1h' });
            await request(app).get('/api/auth/me').set('Cookie', `bloom_session=${legacy}`).expect(200);
        });
    });
});
