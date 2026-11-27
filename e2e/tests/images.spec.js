/**
 * Images must load on first visit, on a normal reload and on a hard reload
 * (cache disabled), including deep links such as /shop/5 and photos uploaded
 * through the admin (served by the API on another origin).
 * Fails if any <img> on the page ends up with naturalWidth === 0.
 */
import { test, expect } from '@playwright/test';
import { ADMIN, API, apiLogin, csrfHeader, SEED_PASSWORD } from './helpers.js';

const CUSTOMER = { email: 'dara@example.com', password: SEED_PASSWORD };

// 8×8 PNG (valid image; the API re-encodes it to WebP)
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWO4ElyHFTEMLQkANa9pQY14w8MAAAAASUVORK5CYII=', 'base64');

// Images inside display:none containers (e.g. the phone layout on a desktop
// screen) are never loaded by the browser, by design — only judge rendered ones.

/** Scroll through the page so lazy images load, then report broken ones. */
async function brokenImages(page) {
    await page.waitForLoadState('networkidle');
    await page.evaluate(async () => {
        for (let y = 0; y <= document.body.scrollHeight; y += 400) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
        // Lazy images inside inner scroll boxes (e.g. the admin table) only load when
        // that box is scrolled; load every rendered image now so each URL is verified
        for (const img of document.images) {
            if (img.getClientRects().length > 0 && img.loading === 'lazy') img.loading = 'eager';
        }
    });
    await page.waitForFunction(() => [...document.images].filter((img) => img.getClientRects().length > 0).every((img) => img.complete),
        null, { timeout: 15_000 }).catch(() => {});
    return page.evaluate(() => [...document.images]
        .filter((img) => img.getClientRects().length > 0)
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.currentSrc || img.src));
}

async function expectImagesOnReload(page, path, { minImages = 1 } = {}) {
    const cdp = await page.context().newCDPSession(page);
    await page.goto(path);
    for (const mode of ['first visit', 'reload', 'hard reload']) {
        if (mode === 'reload') await page.reload();
        if (mode === 'hard reload') {
            await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
            await page.reload();
        }
        const broken = await brokenImages(page);
        const count = await page.evaluate(() => [...document.images].filter((img) => img.getClientRects().length > 0).length);
        expect(broken, `${path} (${mode}): broken images`).toEqual([]);
        expect(count, `${path} (${mode}): expected at least ${minImages} image(s)`).toBeGreaterThanOrEqual(minImages);
        // The honest placeholder must not stand in for a photo that should exist
        if (minImages > 0) expect(await page.getByText('Photo coming soon').count(), `${path} (${mode})`).toBe(0);
    }
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
}

test.describe('images survive reloads', () => {
    test('public pages: home, shop and a deep-linked product page', async ({ page }) => {
        await expectImagesOnReload(page, '/', { minImages: 6 });
        await expectImagesOnReload(page, '/shop', { minImages: 8 });
        await expectImagesOnReload(page, '/shop/5');
    });

    test('customer pages: cart, checkout, orders and an order', async ({ browser }) => {
        const context = await browser.newContext();
        await apiLogin(context.request, CUSTOMER);
        const headers = await csrfHeader(context.request);
        const flowers = (await (await context.request.get(`${API}/flowers?limit=3`)).json()).data.filter((f) => f.stock > 0);
        await context.request.post(`${API}/cart`, { headers, data: { flowerId: flowers[0].id, quantity: 1 } });
        let orders = (await (await context.request.get(`${API}/orders`)).json()).data;
        if (orders.length === 0) {
            await context.request.post(`${API}/cart`, { headers, data: { flowerId: flowers[1].id, quantity: 1 } });
            const config = (await (await context.request.get(`${API}/store/config`)).json()).data;
            await context.request.post(`${API}/orders`, {
                headers, data: { fulfillmentMethod: 'pickup', deliveryDate: config.earliestDeliveryDate, deliverySlot: config.deliverySlots.at(-1) },
            });
            await context.request.post(`${API}/cart`, { headers, data: { flowerId: flowers[0].id, quantity: 1 } });
            orders = (await (await context.request.get(`${API}/orders`)).json()).data;
        }

        const page = await context.newPage();
        await expectImagesOnReload(page, '/cart');
        await expectImagesOnReload(page, '/checkout', { minImages: 0 }); // first step has no photos
        await expectImagesOnReload(page, '/orders');
        await expectImagesOnReload(page, `/orders/${orders[0].id}`);
        await context.close();
    });

    test('admin pages and an uploaded photo served by the API', async ({ browser }) => {
        const context = await browser.newContext();
        await apiLogin(context.request, ADMIN);
        const page = await context.newPage();
        await expectImagesOnReload(page, '/admin/flowers', { minImages: 10 });
        await expectImagesOnReload(page, '/admin', { minImages: 0 });

        // Upload a photo, put it on a product, and check it shows on the shop's own origin
        const headers = await csrfHeader(context.request);
        const upload = await context.request.post(`${API}/admin/uploads`, {
            headers, multipart: { image: { name: 'e2e.png', mimeType: 'image/png', buffer: PNG } },
        });
        expect(upload.status(), `upload failed: ${await upload.text()}`).toBe(201);
        const imageUrl = (await upload.json()).data.url;
        const created = await context.request.post(`${API}/admin/flowers`, {
            headers, data: { name: 'E2E Uploaded Photo Bouquet', price: 10, stock: 1, category: 'mixed', image: imageUrl },
        });
        const flowerId = (await created.json()).data.id;
        try {
            const guest = await browser.newPage();
            await expectImagesOnReload(guest, `/shop/${flowerId}`);
            await guest.close();
        } finally {
            await context.request.delete(`${API}/admin/flowers/${flowerId}`, { headers });
            await context.close();
        }
    });
});
