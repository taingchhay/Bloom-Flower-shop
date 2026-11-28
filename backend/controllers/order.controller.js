import { Op } from 'sequelize';
import models from '../models/index.js';
import { createOrderFromCart, reorderToCart, cancelOwnOrder } from '../services/orderService.js';
import { paymentService } from '../services/payment/index.js';

const itemInclude = {
    model: models.OrderItem,
    include: [{ model: models.Flower, attributes: ['id', 'name', 'image', 'isActive'] }],
};

/**
 * @route POST /api/orders
 * The order is rebuilt from the user's cart in the DB and priced on the
 * server. Any prices or totals in the request body are ignored.
 */
export const createOrder = async (req, res, next) => {
    try {
        const order = await createOrderFromCart(req.user.id, req.body);
        const payment = await paymentService.createPayment(order);
        res.status(201).json({ success: true, message: 'Order placed', orderId: order.id, data: order, payment });
    } catch (error) {
        next(error);
    }
};

/** @route GET /api/orders — all of the user's orders, including cancelled */
export const getOrders = async (req, res, next) => {
    try {
        const orders = await models.Order.findAll({
            where: { userId: req.user.id },
            order: [['createdAt', 'DESC']],
            include: [itemInclude],
        });
        res.json({ success: true, data: orders });
    } catch (error) {
        next(error);
    }
};

/** @route GET /api/orders/recent — last 5 orders */
export const getRecentOrders = async (req, res, next) => {
    try {
        const orders = await models.Order.findAll({
            where: { userId: req.user.id },
            order: [['createdAt', 'DESC']],
            limit: 5,
            include: [itemInclude],
        });
        res.json({ success: true, data: orders });
    } catch (error) {
        next(error);
    }
};

/** @route GET /api/orders/:id — own orders only */
export const getOrderById = async (req, res, next) => {
    try {
        const order = await models.Order.findOne({
            where: { id: req.params.id, userId: req.user.id },
            include: [itemInclude],
        });
        if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
        res.json({ success: true, data: order });
    } catch (error) {
        next(error);
    }
};

/** @route PATCH /api/orders/:id/payment-reference — while payment is still pending */
export const setPaymentReference = async (req, res, next) => {
    try {
        const order = await models.Order.findOne({
            where: { id: req.params.id, userId: req.user.id, paymentStatus: { [Op.ne]: 'completed' } },
        });
        if (!order) return res.status(404).json({ success: false, message: 'Order not found or already paid' });
        await order.update({ paymentReference: req.body.paymentReference });
        res.json({ success: true, message: 'Payment reference saved', data: order });
    } catch (error) {
        next(error);
    }
};

/** @route POST /api/orders/:id/reorder — put the order's items back in the cart */
export const reorder = async (req, res, next) => {
    try {
        const result = await reorderToCart(req.user.id, req.params.id);
        res.json({ success: true, data: result });
    } catch (error) {
        next(error);
    }
};

/**
 * @route POST /api/orders/:id/cancel
 * Customer cancels their own order: only while payment is pending and before
 * preparation starts (enforced in the service). Stock is restored.
 */
export const cancelOrder = async (req, res, next) => {
    try {
        await cancelOwnOrder(req.user.id, req.params.id);
        const order = await models.Order.findOne({ where: { id: req.params.id, userId: req.user.id }, include: [itemInclude] });
        res.json({ success: true, message: 'Your order has been cancelled', data: order });
    } catch (error) {
        next(error);
    }
};
