import { Op } from 'sequelize';
import models from '../models/index.js';
import { updateOrderStatus as changeStatus, updatePaymentStatus as changePayment } from '../services/orderService.js';

const { Order, OrderItem, User, Flower } = models;

const orderIncludes = [
    { model: User, attributes: ['id', 'username', 'email', 'phone'] },
    {
        model: OrderItem,
        include: [{ model: Flower, attributes: ['id', 'name', 'image', 'isActive'] }],
    },
];

/**
 * @route GET /api/admin/orders?page=&limit=&status=&paymentStatus=&search=&needs=
 * Items are included (no per-order requests). Newest first.
 * needs: 'payment' (pending payment) | 'fulfilment' (paid, not yet out)
 */
export const getAllOrders = async (req, res, next) => {
    try {
        const { page, limit, status, paymentStatus, search, needs } = req.validated.query;

        const where = {};
        if (status) where.orderStatus = status;
        if (paymentStatus) where.paymentStatus = paymentStatus;
        if (needs === 'payment') Object.assign(where, { paymentStatus: 'pending', orderStatus: { [Op.ne]: 'cancelled' } });
        if (needs === 'fulfilment') Object.assign(where, { paymentStatus: 'completed', orderStatus: ['placed', 'confirmed', 'preparing'] });
        if (search) {
            const id = Number(search.replace(/^#/, ''));
            where[Op.or] = [
                ...(Number.isInteger(id) && id > 0 ? [{ id }] : []),
                { '$User.username$': { [Op.iLike]: `%${search}%` } },
                { '$User.email$': { [Op.iLike]: `%${search}%` } },
            ];
        }

        // Count and page on orders alone, then load the includes for that page
        const { count, rows: idRows } = await Order.findAndCountAll({
            where,
            include: [{ model: User, attributes: [] }],
            attributes: ['id'],
            order: [['createdAt', 'DESC'], ['id', 'DESC']],
            limit,
            offset: (page - 1) * limit,
            subQuery: false,
        });

        const ids = idRows.map((r) => r.id);
        const orders = ids.length
            ? await Order.findAll({ where: { id: ids }, include: orderIncludes, order: [['createdAt', 'DESC'], ['id', 'DESC']] })
            : [];

        res.json({
            success: true,
            data: orders,
            pagination: { page, limit, total: count, pages: Math.max(1, Math.ceil(count / limit)) },
        });
    } catch (error) {
        next(error);
    }
};

/** @route GET /api/admin/orders/:id */
export const getOrderById = async (req, res, next) => {
    try {
        const order = await Order.findByPk(req.params.id, { include: orderIncludes });
        if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
        res.json({ success: true, data: order });
    } catch (error) {
        next(error);
    }
};

/** @route PATCH /api/admin/orders/:id/status  {status, reason?} — cancelling restores stock; reason is emailed to the customer */
export const updateOrderStatus = async (req, res, next) => {
    try {
        await changeStatus(req.params.id, req.body.status, { cancelledBy: 'admin', reason: req.body.reason });
        const order = await Order.findByPk(req.params.id, { include: orderIncludes });
        res.status(200).json({ success: true, message: 'Order status updated', data: order });
    } catch (error) {
        next(error);
    }
};

/** @route PATCH /api/admin/orders/:id/payment-status  {paymentStatus} */
export const updatePaymentStatus = async (req, res, next) => {
    try {
        await changePayment(req.params.id, req.body.paymentStatus);
        const order = await Order.findByPk(req.params.id, { include: orderIncludes });
        res.status(200).json({ success: true, message: 'Payment status updated', data: order });
    } catch (error) {
        next(error);
    }
};
