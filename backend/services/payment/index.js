/**
 * Payment service interface.
 *
 * Today the only provider is `manualQr`: the customer scans the shop's
 * static QR code, the order is created with paymentStatus "pending" and
 * an admin marks it paid after checking the bank account.
 *
 * To plug in a gateway later (e.g. ABA PayWay KHQR), add a provider with
 * the same shape and select it with PAYMENT_PROVIDER:
 *
 *   createPayment(order)       → { method, instructions, qrImageUrl?, expiresAt? }
 *   handleCallback(req)        → { orderId, status: 'completed'|'failed', reference }
 *   checkStatus(order)         → 'pending' | 'completed' | 'failed'
 */

const manualQr = {
    method: 'qr_code',
    async createPayment() {
        return {
            method: 'qr_code',
            qrImageUrl: null, // static image served by the front end
            instructions: 'Scan the QR code with your banking app. We will confirm your order once we verify your payment.',
        };
    },
    async handleCallback() {
        throw new Error('manualQr provider has no callbacks');
    },
    async checkStatus(order) {
        return order.paymentStatus;
    },
};

const providers = { manualQr };

export const paymentService = providers[process.env.PAYMENT_PROVIDER || 'manualQr'] || manualQr;
