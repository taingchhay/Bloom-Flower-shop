/**
 * Responsive smoke test: every route at 375 / 768 / 1280 px must render
 * without horizontal page overflow. Screenshots are attached to the report.
 */
import { test, expect } from '@playwright/test';
import { ADMIN, API, apiLogin, csrfHeader, SEED_PASSWORD } from './helpers.js';

const WIDTHS = [375, 768, 1280];
const CUSTOMER = { email: 'sokha@example.com', password: SEED_PASSWORD };

const publicRoutes = ['/', '/shop', '/shop/1', '/login', '/register', '/forgot-password',
    '/reset-password?token=layout-check-token-000000', '/contact', '/unauthorized', '/no-such-page'];
const customerRoutes = ['/dashboard', '/cart', '/checkout', '/orders', '/shipping-address', '/account'];
const adminRoutes = ['/admin', '/admin/orders', '/admin/flowers', '/admin/users'];

async function checkRoute(page, route, testInfo) {
    for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        await testInfo.attach(`${route.replace(/[^\w]+/g, '_') || 'home'}-${width}.png`, {
            body: await page.screenshot({ fullPage: true }), contentType: 'image/png',
        });
        expect(overflow, `${route} overflows horizontally by ${overflow}px at ${width}px`).toBeLessThanOrEqual(1);
    }
}

test.describe('no horizontal overflow', () => {
    for (const route of publicRoutes) {
        test(`public ${route}`, async ({ page }, testInfo) => {
            await checkRoute(page, route, testInfo);
        });
    }

    test.describe('customer', () => {
        let context;
        test.beforeAll(async ({ browser }) => {
            // One login for the whole group (the auth endpoints are rate limited)
            context = await browser.newContext();
            await apiLogin(context.request, CUSTOMER);
            const flowers = (await (await context.request.get(`${API}/flowers?limit=2`)).json()).data;
            await context.request.post(`${API}/cart`, { headers: await csrfHeader(context.request), data: { flowerId: flowers[0].id, quantity: 1 } });
        });
        test.afterAll(async () => { await context?.close(); });

        for (const route of customerRoutes) {
            test(`customer ${route}`, async ({}, testInfo) => {
                const page = await context.newPage();
                await checkRoute(page, route, testInfo);
                await page.close();
            });
        }
    });

    test.describe('admin', () => {
        let context;
        test.beforeAll(async ({ browser }) => {
            context = await browser.newContext();
            await apiLogin(context.request, ADMIN);
        });
        test.afterAll(async () => { await context?.close(); });

        for (const route of adminRoutes) {
            test(`admin ${route}`, async ({}, testInfo) => {
                const page = await context.newPage();
                await checkRoute(page, route, testInfo);
                await page.close();
            });
        }
    });
});
