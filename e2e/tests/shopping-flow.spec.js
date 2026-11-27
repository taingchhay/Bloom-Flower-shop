/**
 * The main customer + admin journey, end to end, in one ordered suite:
 * register → shop → product → cart (merge, quantity, remove, undo) → checkout
 * (date, slot, card message) → confirmation → admin marks paid → revenue
 * updates → customer cancel rules → password reset ends the old session → CSRF.
 */
import { test, expect } from '@playwright/test';
import { ADMIN, API, apiLogin, csrfHeader, latestEmail, unique } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const customer = { username: unique('e2e_'), password: 'e2e-password-1' };
customer.email = `${customer.username}@example.com`;
let page; // the customer's browser tab, kept across steps
let paidOrderId;
let paidTotal;

test.beforeAll(async ({ browser }) => {
    page = await (await browser.newContext()).newPage();
});

test('register a new customer', async () => {
    await page.goto('/register');
    await page.getByLabel('Username').fill(customer.username);
    await page.getByLabel('Email').fill(customer.email);
    await page.getByLabel('Phone').fill('012 555 010');
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill(customer.password);
    await page.getByLabel('Confirm password').fill(customer.password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: `Hello, ${customer.username}` })).toBeVisible();
});

test('shop → product page → add to cart; adding again merges the line', async () => {
    await page.goto('/shop');
    await page.getByRole('button', { name: 'Tulips', exact: true }).click();
    await expect(page).toHaveURL(/category=tulips/);
    await page.getByRole('link', { name: 'Pink Tulip Bouquet' }).click();
    await expect(page.getByRole('heading', { name: 'Pink Tulip Bouquet' })).toBeVisible();
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByText('Pink Tulip Bouquet added to cart').first()).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/shop\?category=tulips$/);
    await page.getByRole('button', { name: 'Add Pink Tulip Bouquet to cart' }).click();
    await expect(page.getByRole('link', { name: 'Cart, 2 items' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Add Purple Tulip Bunch to cart' }).click();
    await expect(page.getByRole('link', { name: 'Cart, 3 items' }).first()).toBeVisible();
});

test('cart: merged quantity, change quantity (saved), remove and undo', async () => {
    await page.goto('/cart');
    const pinkQty = page.getByRole('group', { name: 'Quantity of Pink Tulip Bouquet' });
    await expect(pinkQty).toContainText('2');
    await pinkQty.getByRole('button', { name: 'Increase quantity' }).click();
    await expect(pinkQty).toContainText('3');
    await page.reload();
    await expect(page.getByRole('group', { name: 'Quantity of Pink Tulip Bouquet' })).toContainText('3');

    const purpleLine = page.locator('li', { hasText: 'Purple Tulip Bunch' });
    await purpleLine.getByRole('button', { name: 'Remove' }).click();
    await expect(page.locator('li', { hasText: 'Purple Tulip Bunch' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('li', { hasText: 'Purple Tulip Bunch' })).toHaveCount(1);
    await page.locator('li', { hasText: 'Purple Tulip Bunch' }).getByRole('button', { name: 'Remove' }).click();
    await expect(page.locator('li', { hasText: 'Purple Tulip Bunch' })).toHaveCount(0);
});

test('checkout: delivery address, date and slot, card message, payment → confirmation', async () => {
    await page.getByRole('link', { name: 'Continue to checkout' }).click();
    await page.reload(); // checkout must survive a refresh
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();

    await page.getByLabel('Recipient name').fill('Srey Mom');
    await page.getByLabel('Recipient phone').fill('011 222 333');
    await page.getByLabel('Street and house number').fill('No. 12, Street 310');
    await page.getByLabel('Commune / Sangkat').fill('Boeung Keng Kang I');
    await page.getByLabel('District / Khan').fill('Chamkarmon');
    await page.getByLabel('Province / City').fill('Phnom Penh');
    await page.getByRole('button', { name: 'Save and use this address' }).click();
    await expect(page.getByText('Address saved').first()).toBeVisible();

    // Calendar: pick the second available day (so no slot has passed), then the first open slot
    const openDays = page.locator('.delivery-calendar td:not([data-disabled="true"]):not([data-outside="true"]) button');
    await openDays.nth(1).click();
    await expect(page.getByText(/^Selected:/)).toBeVisible();
    await page.locator('input[name="slot"]:not([disabled])').first().check();
    await page.getByRole('button', { name: 'Continue to review' }).click();

    await page.getByLabel(/Gift card message/).fill('Happy birthday, Mom!');
    await expect(page.getByText(/20 \/ 200 characters/)).toBeVisible();
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(page.getByText('We’ll confirm your order once we verify your payment.')).toBeVisible();
    await page.getByLabel('Bank transaction reference (optional)').fill('E2E-REF-1');
    await page.getByRole('button', { name: 'I’ve paid — place order' }).click();

    await expect(page).toHaveURL(/\/orders\/\d+\?placed=1/);
    await expect(page.getByRole('heading', { name: 'Thank you — your order is placed' })).toBeVisible();
    paidOrderId = Number(page.url().match(/orders\/(\d+)/)[1]);
    const order = await (await page.request.get(`${API}/orders/${paidOrderId}`)).json();
    paidTotal = Number(order.data.total);
    expect(order.data.subtotal).toBe('96.00'); // 3 × 32.00, priced by the server
    expect(order.data.cardMessage).toBe('Happy birthday, Mom!');
    await latestEmail(customer.email, { subject: 'received' });
});

test('admin marks the order paid and revenue updates', async ({ browser }) => {
    const admin = await (await browser.newContext()).newPage();
    await apiLogin(admin.request, ADMIN);
    const revenue = async () => (await (await admin.request.get(`${API}/admin/stats?range=7d`)).json()).data.kpis.revenue.value;
    const before = await revenue();

    await admin.goto(`/admin/orders?order=${paidOrderId}`);
    const drawer = admin.getByRole('dialog');
    await expect(drawer.getByText('Happy birthday, Mom!')).toBeVisible();
    await drawer.getByRole('button', { name: 'Mark paid' }).click();
    await expect(admin.getByText('Payment marked paid').first()).toBeVisible();

    expect(await revenue()).toBeCloseTo(before + paidTotal, 2);
    await latestEmail(customer.email, { subject: 'payment confirmed' });
    await admin.context().close();
});

test('customer cancel rules: a paid order cannot be cancelled, an unpaid one can', async () => {
    await page.goto(`/orders/${paidOrderId}`);
    await expect(page.getByRole('heading', { name: 'Timeline' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0);
    const refused = await page.request.post(`${API}/orders/${paidOrderId}/cancel`, { headers: await csrfHeader(page.request) });
    expect(refused.status()).toBe(409);

    // A second, unpaid order (pickup) placed through the API
    const headers = await csrfHeader(page.request);
    const flowers = (await (await page.request.get(`${API}/flowers?search=Sunflower Sunshine`)).json()).data;
    await page.request.post(`${API}/cart`, { headers, data: { flowerId: flowers[0].id, quantity: 1 } });
    const config = (await (await page.request.get(`${API}/store/config`)).json()).data;
    const placed = await page.request.post(`${API}/orders`, {
        headers, data: { fulfillmentMethod: 'pickup', deliveryDate: config.earliestDeliveryDate, deliverySlot: config.deliverySlots.at(-1) },
    });
    expect(placed.status()).toBe(201);
    const unpaidId = (await placed.json()).orderId;

    await page.goto(`/orders/${unpaidId}`);
    await page.getByRole('button', { name: 'Cancel order' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel order' }).click();
    await expect(page.getByText('Cancelled by you')).toBeVisible();
    await latestEmail(customer.email, { subject: 'cancelled' });
});

test('password reset logs the old session out', async ({ browser }) => {
    const otherDevice = await (await browser.newContext()).newPage();
    await otherDevice.goto('/login');
    await otherDevice.getByRole('link', { name: 'Forgot password?' }).click();
    await otherDevice.getByLabel('Email').fill(customer.email);
    await otherDevice.getByRole('button', { name: 'Send reset link' }).click();
    await expect(otherDevice.getByText(/If an account exists for that email/)).toBeVisible();

    const email = await latestEmail(customer.email, { subject: 'reset your password' });
    const path = /\/reset-password\?token=[\w-]+/.exec(email.text)[0];
    await otherDevice.goto(path);
    await otherDevice.getByRole('textbox', { name: 'New password', exact: true }).fill('e2e-new-password-2');
    await otherDevice.getByLabel('Confirm new password').fill('e2e-new-password-2');
    await otherDevice.getByRole('button', { name: 'Change password' }).click();
    await expect(otherDevice.getByRole('heading', { name: 'Password changed' })).toBeVisible();

    // The customer's original session no longer works
    expect((await page.request.get(`${API}/auth/me`)).status()).toBe(401);
    await page.goto('/orders');
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('Email').fill(customer.email);
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill('e2e-new-password-2');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/orders$/);
    await otherDevice.context().close();
});

test('state-changing requests without the CSRF header are rejected', async () => {
    const res = await page.request.post(`${API}/cart`, { data: { flowerId: 1, quantity: 1 } });
    expect(res.status()).toBe(403);
    expect((await res.json()).error).toBe('CSRF_INVALID');
    // The session cookie is httpOnly and nothing is stored in localStorage
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === 'bloom_session')?.httpOnly).toBe(true);
    expect(await page.evaluate(() => Object.keys(localStorage).length)).toBe(0);
});
