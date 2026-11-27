/**
 * Order pricing. All money is computed here, on the server, from DB
 * prices — never from values sent by the browser.
 *
 * Amounts are handled in integer cents to avoid floating-point drift.
 */

import store from '../config/store.js';

export const toCents = (amount) => Math.round(Number(amount) * 100);
export const fromCents = (cents) => Math.round(cents) / 100;

/**
 * @param {Array<{price: number|string, quantity: number}>} lines
 * @param {{fulfillmentMethod?: 'delivery'|'pickup', config?: object}} options
 * @returns {{subtotal, shippingFee, tax, total, lines: Array<{unitPrice, quantity, lineTotal}>}}
 */
export function calculateTotals(lines, { fulfillmentMethod = 'delivery', config = store } = {}) {
    const pricedLines = lines.map((line) => {
        const unitCents = toCents(line.price);
        return { unitCents, quantity: line.quantity, lineCents: unitCents * line.quantity };
    });

    const subtotalCents = pricedLines.reduce((sum, l) => sum + l.lineCents, 0);

    let shippingCents = 0;
    if (fulfillmentMethod === 'delivery' && subtotalCents > 0) {
        const threshold = config.freeShippingThreshold;
        const qualifiesForFree = threshold !== null && threshold !== undefined && subtotalCents >= toCents(threshold);
        shippingCents = qualifiesForFree ? 0 : toCents(config.shippingFee);
    }

    // Tax applies to the goods subtotal
    const taxCents = Math.round(subtotalCents * config.taxRate);
    const totalCents = subtotalCents + shippingCents + taxCents;

    return {
        subtotal: fromCents(subtotalCents),
        shippingFee: fromCents(shippingCents),
        tax: fromCents(taxCents),
        total: fromCents(totalCents),
        lines: pricedLines.map((l) => ({
            unitPrice: fromCents(l.unitCents),
            quantity: l.quantity,
            lineTotal: fromCents(l.lineCents),
        })),
    };
}
