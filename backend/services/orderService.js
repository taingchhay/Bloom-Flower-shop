/**
 * Order lifecycle. Everything that touches money or stock runs inside a
 * DB transaction with the affected flower rows locked, so concurrent
 * checkouts cannot oversell and a failure never leaves a partial order.
 */

import models from '../models/index.js';
import store from '../config/store.js';
import { calculateTotals } from './pricing.js';
import { validateDeliverySchedule } from './delivery.js';
import { HttpError } from '../middleware/errorHandler.js';
import { queueOrderPlaced, queuePaymentConfirmed, queueStatusChanged } from './orderNotifications.js';

const { sequelize, Cart, Flower, Order, OrderItem, ShippingAddress } = models;

const STATUS_FLOW = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];
const FINAL_STATUSES = ['delivered', 'cancelled'];

export const addressSnapshotOf = (address) => ({
    label: address.label,
    recipientName: address.recipientName,
    recipientPhone: address.recipientPhone,
    street: address.street,
    commune: address.commune,
    city: address.city,
    province: address.province,
    postalCode: address.postalCode,
    country: address.country,
});

/** Lock the given flower rows (in id order to avoid deadlocks). */
const lockFlowers = (ids, transaction) => Flower.findAll({
    where: { id: ids },
    order: [['id', 'ASC']],
    lock: transaction.LOCK.UPDATE,
    transaction,
});

/**
 * Build an order from the user's cart in the DB. Client-sent prices or
 * totals are never used.
 */
export async function createOrderFromCart(userId, input) {
    const {
        fulfillmentMethod = 'delivery', shippingAddressId, deliveryDate, deliverySlot,
        cardMessage, paymentReference,
    } = input;

    if (fulfillmentMethod === 'pickup' && !store.pickupEnabled) {
        throw new HttpError(400, 'Pickup is not available');
    }

    const scheduleError = validateDeliverySchedule(deliveryDate, deliverySlot);
    if (scheduleError) throw new HttpError(400, scheduleError, { errors: { deliveryDate: scheduleError } });

    const order = await sequelize.transaction(async (transaction) => {
        const cartRows = await Cart.findAll({ where: { userId }, transaction });
        if (cartRows.length === 0) throw new HttpError(400, 'Your cart is empty');

        const flowers = await lockFlowers(cartRows.map((r) => r.flowerId), transaction);
        const flowerById = new Map(flowers.map((f) => [f.id, f]));

        const problems = [];
        const lines = cartRows.map((row) => {
            const flower = flowerById.get(row.flowerId);
            if (!flower || !flower.isActive) {
                problems.push({ flowerId: row.flowerId, message: `${flower?.name || 'An item'} is no longer available` });
            } else if (flower.stock < row.quantity) {
                problems.push({
                    flowerId: flower.id,
                    message: flower.stock === 0
                        ? `${flower.name} is out of stock`
                        : `Only ${flower.stock} × ${flower.name} left`,
                });
            }
            return { flower, quantity: row.quantity, price: flower?.price ?? 0 };
        });
        if (problems.length > 0) {
            throw new HttpError(409, problems.map((p) => p.message).join('. '), { problems });
        }

        let address = null;
        if (fulfillmentMethod === 'delivery') {
            address = await ShippingAddress.findOne({ where: { id: shippingAddressId, userId }, transaction });
            if (!address) throw new HttpError(400, 'Please choose a delivery address');
        }

        const totals = calculateTotals(lines, { fulfillmentMethod });

        const order = await Order.create({
            userId,
            fulfillmentMethod,
            shippingAddressId: address?.id ?? null,
            addressSnapshot: address ? addressSnapshotOf(address) : null,
            deliveryDate,
            deliverySlot,
            cardMessage: cardMessage || null,
            paymentMethod: 'qr_code',
            paymentStatus: 'pending',
            paymentReference: paymentReference || null,
            orderStatus: 'placed',
            subtotal: totals.subtotal,
            shippingFee: totals.shippingFee,
            tax: totals.tax,
            total: totals.total,
        }, { transaction });

        await OrderItem.bulkCreate(lines.map((line, i) => ({
            orderId: order.id,
            flowerId: line.flower.id,
            flowerName: line.flower.name,
            flowerImage: line.flower.image,
            quantity: line.quantity,
            unitPrice: totals.lines[i].unitPrice,
            totalPrice: totals.lines[i].lineTotal,
        })), { transaction });

        for (const line of lines) {
            await line.flower.decrement('stock', { by: line.quantity, transaction });
        }

        // Queued in this transaction: the email exists exactly when the order does
        await queueOrderPlaced(order.id, transaction);

        await Cart.destroy({ where: { userId }, transaction });

        return order;
    });

    return order;
}

/**
 * Move an order along the florist workflow, or cancel it (stock is restored).
 * options.cancelledBy ('admin' | 'customer') and options.reason are recorded on cancel;
 * options.canCancel(order) lets the caller add its own rule (customer cancellation).
 */
export async function updateOrderStatus(orderId, status, { cancelledBy = 'admin', reason = null, canCancel, userId } = {}) {
    return sequelize.transaction(async (transaction) => {
        const where = userId ? { id: orderId, userId } : { id: orderId };
        const order = await Order.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
        if (!order) throw new HttpError(404, 'Order not found');
        if (status === 'cancelled' && canCancel) canCancel(order);

        if (order.orderStatus === status) return order;
        if (FINAL_STATUSES.includes(order.orderStatus)) {
            throw new HttpError(409, `This order is already ${order.orderStatus.replace(/_/g, ' ')}`);
        }

        if (status === 'cancelled') {
            const items = await OrderItem.findAll({ where: { orderId }, transaction });
            const flowers = await lockFlowers(items.map((i) => i.flowerId).filter(Boolean), transaction);
            const flowerById = new Map(flowers.map((f) => [f.id, f]));
            for (const item of items) {
                const flower = flowerById.get(item.flowerId);
                if (flower) await flower.increment('stock', { by: item.quantity, transaction });
            }
            order.cancelledAt = new Date();
            order.cancelledBy = cancelledBy;
            order.cancelReason = reason || null;
        } else {
            if (STATUS_FLOW.indexOf(status) < STATUS_FLOW.indexOf(order.orderStatus)) {
                throw new HttpError(409, 'An order cannot move back to an earlier status');
            }
            if (status === 'out_for_delivery' && !order.shippedAt) order.shippedAt = new Date();
            if (status === 'delivered') {
                order.deliveredAt = new Date();
                if (!order.shippedAt) order.shippedAt = order.deliveredAt;
            }
        }

        order.orderStatus = status;
        await order.save({ transaction });
        await queueStatusChanged(order.id, status, transaction);
        return order;
    });
}

/**
 * Customer self-service cancel: only while payment is still pending and the
 * florists haven't started preparing. Enforced here, not just in the UI.
 */
export async function cancelOwnOrder(userId, orderId) {
    return updateOrderStatus(orderId, 'cancelled', {
        userId,
        cancelledBy: 'customer',
        canCancel: (order) => {
            if (order.orderStatus === 'cancelled') throw new HttpError(409, 'This order is already cancelled');
            if (order.paymentStatus !== 'pending' || !['placed', 'confirmed'].includes(order.orderStatus)) {
                throw new HttpError(409, 'This order can no longer be cancelled online. Please contact us.');
            }
        },
    });
}

/** Admin: record the payment check. Marking paid confirms a placed order. */
export async function updatePaymentStatus(orderId, paymentStatus) {
    return sequelize.transaction(async (transaction) => {
        const order = await Order.findByPk(orderId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!order) throw new HttpError(404, 'Order not found');

        const wasPaid = order.paymentStatus === 'completed';
        order.paymentStatus = paymentStatus;
        if (paymentStatus === 'completed') {
            order.paidAt = order.paidAt || new Date();
            if (order.orderStatus === 'placed') order.orderStatus = 'confirmed';
        } else {
            order.paidAt = null;
        }
        await order.save({ transaction });
        if (paymentStatus === 'completed' && !wasPaid && order.orderStatus !== 'cancelled') {
            await queuePaymentConfirmed(order.id, transaction);
        }
        return order;
    });
}

/** Customer: put the items of a past order back in the cart (capped at stock). */
export async function reorderToCart(userId, orderId) {
    const order = await Order.findOne({ where: { id: orderId, userId }, include: [OrderItem] });
    if (!order) throw new HttpError(404, 'Order not found');

    const added = [];
    const skipped = [];
    await sequelize.transaction(async (transaction) => {
        for (const item of order.OrderItems) {
            const flower = item.flowerId ? await Flower.findByPk(item.flowerId, { transaction }) : null;
            if (!flower || !flower.isActive || flower.stock < 1) {
                skipped.push(item.flowerName || flower?.name || 'An item');
                continue;
            }
            const existing = await Cart.findOne({ where: { userId, flowerId: flower.id }, transaction });
            const quantity = Math.min((existing?.quantity || 0) + item.quantity, flower.stock, 99);
            if (existing) {
                await existing.update({ quantity, unit_price: flower.price }, { transaction });
            } else {
                await Cart.create({ userId, flowerId: flower.id, quantity, unit_price: flower.price }, { transaction });
            }
            added.push(flower.name);
        }
    });
    return { added, skipped };
}
