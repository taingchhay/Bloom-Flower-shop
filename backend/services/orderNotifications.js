/**
 * Order emails. Each function is called INSIDE the transaction of the order
 * change and queues the email in the outbox with that transaction, so the
 * email exists exactly when the change is saved (and is rolled back with it).
 * Delivery and retries are handled by the outbox worker.
 */

import models from '../models/index.js';
import store from '../config/store.js';
import { sendEmail } from './email/index.js';
import { orderReceivedEmail, paymentConfirmedEmail, statusUpdateEmail, newOrderShopEmail } from './email/templates.js';

const loadOrder = (orderId, transaction) => models.Order.findByPk(orderId, {
    include: [
        { model: models.User, attributes: ['id', 'username', 'email'] },
        { model: models.OrderItem },
    ],
    transaction,
});

const queue = (to, email, transaction) =>
    (email ? sendEmail({ to, subject: email.subject, html: email.html, text: email.text }, { transaction }) : null);

/** Customer "order received" + optional shop notification. */
export async function queueOrderPlaced(orderId, transaction) {
    const order = await loadOrder(orderId, transaction);
    await queue(order.User?.email, orderReceivedEmail(order), transaction);
    if (store.notifyEmail) await queue(store.notifyEmail, newOrderShopEmail(order), transaction);
}

export async function queuePaymentConfirmed(orderId, transaction) {
    const order = await loadOrder(orderId, transaction);
    await queue(order.User?.email, paymentConfirmedEmail(order), transaction);
}

/** Out for delivery / ready, delivered, cancelled. Other statuses send nothing. */
export async function queueStatusChanged(orderId, status, transaction) {
    if (!['out_for_delivery', 'delivered', 'cancelled'].includes(status)) return;
    const order = await loadOrder(orderId, transaction);
    await queue(order.User?.email, statusUpdateEmail(order, status, order.cancelReason), transaction);
}
