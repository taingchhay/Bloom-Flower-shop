import { Op } from 'sequelize';
import models from '../models/index.js';
import { toCents, fromCents } from '../services/pricing.js';

const { Cart, Flower, Order, OrderItem } = models;

const ACTIVE_STATUSES = ['placed', 'confirmed', 'preparing', 'out_for_delivery'];

/**
 * @route GET /api/me/summary
 * Real numbers for the customer dashboard:
 * - cart: number of items (total quantity) and value at current DB prices
 * - totalOrders: all orders except cancelled
 * - totalSpent: paid (completed), non-cancelled orders
 * - activeOrders: orders not yet delivered or cancelled
 * - latestActiveOrder: most recent active order with its items
 */
export const getSummary = async (req, res, next) => {
    try {
        const userId = req.user.id;

        const [cartRows, totalOrders, totalSpent, activeOrders, latestActiveOrder] = await Promise.all([
            Cart.findAll({ where: { userId }, include: { model: Flower, as: 'flower', attributes: ['price', 'isActive', 'stock'] } }),
            Order.count({ where: { userId, orderStatus: { [Op.ne]: 'cancelled' } } }),
            Order.sum('total', { where: { userId, paymentStatus: 'completed', orderStatus: { [Op.ne]: 'cancelled' } } }),
            Order.count({ where: { userId, orderStatus: ACTIVE_STATUSES } }),
            Order.findOne({
                where: { userId, orderStatus: ACTIVE_STATUSES },
                order: [['createdAt', 'DESC']],
                include: [{ model: OrderItem }],
            }),
        ]);

        const sellable = cartRows.filter((r) => r.flower?.isActive && r.flower.stock > 0);
        const cartValueCents = sellable.reduce((sum, r) => sum + toCents(r.flower.price) * r.quantity, 0);

        res.json({
            success: true,
            data: {
                username: req.user.username,
                cartItemCount: cartRows.reduce((sum, r) => sum + r.quantity, 0),
                cartValue: fromCents(cartValueCents),
                totalOrders,
                totalSpent: Number(totalSpent) || 0,
                activeOrders,
                latestActiveOrder,
            },
        });
    } catch (error) {
        next(error);
    }
};
