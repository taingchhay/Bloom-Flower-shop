/**
 * Admin KPIs. Definitions (also shown as tooltips in the dashboard):
 *
 * - Revenue: sum of `total` for orders with paymentStatus = 'completed'
 *   and orderStatus != 'cancelled', created in the range.
 * - Orders: count of non-cancelled orders created in the range.
 * - Average order value: Revenue ÷ number of paid, non-cancelled orders in the range.
 * - Change %: vs the previous period of the same length; null when the
 *   previous value is 0 (shown as "—").
 * - Repeat-customer rate (all time): customers with ≥ 2 paid orders ÷
 *   customers with ≥ 1 paid order.
 */

import { Op } from 'sequelize';
import models from '../models/index.js';
import store from '../config/store.js';

const { sequelize, Order, OrderItem, User, Flower } = models;

const RANGES = { '7d': 7, '30d': 30, '90d': 90 };
const PAID = `o."paymentStatus" = 'completed' AND o."orderStatus" <> 'cancelled'`;

const select = (sql, replacements) => sequelize.query(sql, { replacements, type: sequelize.QueryTypes.SELECT });

async function periodTotals(from, to) {
    const [row] = await select(`
        SELECT
            COALESCE(SUM(CASE WHEN ${PAID} THEN o.total END), 0) AS revenue,
            COUNT(*) FILTER (WHERE o."orderStatus" <> 'cancelled') AS orders,
            COUNT(*) FILTER (WHERE ${PAID}) AS "paidOrders"
        FROM orders o
        WHERE o."createdAt" >= :from AND o."createdAt" < :to`, { from, to });
    const revenue = Number(row.revenue);
    const paidOrders = Number(row.paidOrders);
    return {
        revenue,
        orders: Number(row.orders),
        paidOrders,
        averageOrderValue: paidOrders > 0 ? Math.round((revenue / paidOrders) * 100) / 100 : null,
    };
}

const change = (current, previous) =>
    previous === null || previous === 0 || current === null ? null : Math.round(((current - previous) / previous) * 1000) / 10;

/** @route GET /api/admin/stats?range=7d|30d|90d */
export const getStats = async (req, res, next) => {
    try {
        const range = RANGES[req.validated.query.range] ? req.validated.query.range : '30d';
        const days = RANGES[range];
        const to = new Date();
        const from = new Date(to.getTime() - days * 86400000);
        const prevFrom = new Date(from.getTime() - days * 86400000);
        const tz = store.timezone;

        const [current, previous, pendingPayment, awaitingFulfilment, lowStock, topSellers, byCategory, daily,
            newCustomers, prevNewCustomers, repeat, recentOrders] = await Promise.all([
            periodTotals(from, to),
            periodTotals(prevFrom, from),
            Order.count({ where: { paymentStatus: 'pending', orderStatus: { [Op.ne]: 'cancelled' } } }),
            Order.count({ where: { paymentStatus: 'completed', orderStatus: ['placed', 'confirmed', 'preparing'] } }),
            Flower.findAll({
                where: { isActive: true, stock: { [Op.lte]: store.lowStockThreshold } },
                attributes: ['id', 'name', 'stock', 'image'],
                order: [['stock', 'ASC'], ['name', 'ASC']],
            }),
            select(`
                SELECT i."flowerId", COALESCE(MAX(i."flowerName"), MAX(f.name)) AS name,
                       SUM(i.quantity)::int AS units, SUM(i."totalPrice") AS revenue
                FROM order_items i
                JOIN orders o ON o.id = i."orderId"
                LEFT JOIN flowers f ON f.id = i."flowerId"
                WHERE ${PAID} AND o."createdAt" >= :from AND o."createdAt" < :to
                GROUP BY i."flowerId"
                ORDER BY units DESC, revenue DESC
                LIMIT 5`, { from, to }),
            select(`
                SELECT COALESCE(f.category::text, 'unknown') AS category, SUM(i."totalPrice") AS revenue
                FROM order_items i
                JOIN orders o ON o.id = i."orderId"
                LEFT JOIN flowers f ON f.id = i."flowerId"
                WHERE ${PAID} AND o."createdAt" >= :from AND o."createdAt" < :to
                GROUP BY f.category
                ORDER BY revenue DESC`, { from, to }),
            select(`
                SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COALESCE(SUM(o.total), 0) AS revenue
                FROM generate_series(
                    date_trunc('day', (:from)::timestamptz AT TIME ZONE :tz) + interval '1 day',
                    date_trunc('day', (:to)::timestamptz AT TIME ZONE :tz),
                    interval '1 day') AS d(day)
                LEFT JOIN orders o
                    ON date_trunc('day', o."createdAt" AT TIME ZONE :tz) = d.day AND ${PAID}
                GROUP BY d.day
                ORDER BY d.day`, { from, to, tz }),
            User.count({ where: { role: 'customer', createdAt: { [Op.gte]: from, [Op.lt]: to } } }),
            User.count({ where: { role: 'customer', createdAt: { [Op.gte]: prevFrom, [Op.lt]: from } } }),
            select(`
                SELECT COUNT(*) FILTER (WHERE n >= 1)::int AS buyers, COUNT(*) FILTER (WHERE n >= 2)::int AS repeaters
                FROM (SELECT o."userId", COUNT(*) AS n FROM orders o WHERE ${PAID} GROUP BY o."userId") t`),
            Order.findAll({
                order: [['createdAt', 'DESC']],
                limit: 8,
                include: [
                    { model: User, attributes: ['id', 'username', 'email'] },
                    { model: OrderItem, attributes: ['id', 'flowerName', 'quantity'] },
                ],
            }),
        ]);

        const [{ buyers, repeaters }] = repeat;

        res.json({
            success: true,
            data: {
                range,
                from,
                to,
                kpis: {
                    revenue: { value: current.revenue, change: change(current.revenue, previous.revenue) },
                    orders: { value: current.orders, change: change(current.orders, previous.orders) },
                    averageOrderValue: {
                        value: current.averageOrderValue,
                        change: change(current.averageOrderValue, previous.averageOrderValue),
                    },
                    paidOrders: current.paidOrders,
                },
                attention: { pendingPayment, awaitingFulfilment, lowStock, lowStockThreshold: store.lowStockThreshold },
                topSellers: topSellers.map((t) => ({ ...t, revenue: Number(t.revenue) })),
                revenueByCategory: byCategory.map((c) => ({ ...c, revenue: Number(c.revenue) })),
                dailyRevenue: daily.map((d) => ({ date: d.date, revenue: Number(d.revenue) })),
                customers: {
                    newCustomers,
                    newCustomersChange: change(newCustomers, prevNewCustomers),
                    buyers,
                    repeaters,
                    repeatRate: buyers > 0 ? Math.round((repeaters / buyers) * 1000) / 10 : null,
                },
                recentOrders,
            },
        });
    } catch (error) {
        next(error);
    }
};
