import { Op } from 'sequelize';
import models from '../models/index.js';

const { sequelize, User } = models;

const PAID = `o."paymentStatus" = 'completed' AND o."orderStatus" <> 'cancelled'`;

/**
 * @route GET /api/admin/users?search=&page=&limit=
 * Customers with order count (non-cancelled), total spent (paid,
 * non-cancelled) and last order date. Password hashes are never selected.
 */
export const getUsers = async (req, res, next) => {
    try {
        const { search, page, limit } = req.validated.query;

        const where = { role: 'customer' };
        if (search) {
            where[Op.or] = [
                { username: { [Op.iLike]: `%${search}%` } },
                { email: { [Op.iLike]: `%${search}%` } },
                { phone: { [Op.iLike]: `%${search}%` } },
            ];
        }

        const { rows, count } = await User.findAndCountAll({
            where,
            attributes: [
                'id', 'username', 'email', 'phone', 'createdAt',
                [sequelize.literal(`(SELECT COUNT(*) FROM orders o WHERE o."userId" = "User"."id" AND o."orderStatus" <> 'cancelled')`), 'orderCount'],
                [sequelize.literal(`(SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o."userId" = "User"."id" AND ${PAID})`), 'totalSpent'],
                [sequelize.literal(`(SELECT MAX(o."createdAt") FROM orders o WHERE o."userId" = "User"."id")`), 'lastOrderAt'],
            ],
            order: [['createdAt', 'DESC']],
            limit,
            offset: (page - 1) * limit,
        });

        res.json({
            success: true,
            data: rows.map((u) => {
                const json = u.toJSON();
                return { ...json, orderCount: Number(json.orderCount), totalSpent: Number(json.totalSpent) };
            }),
            pagination: { page, limit, total: count, pages: Math.max(1, Math.ceil(count / limit)) },
        });
    } catch (error) {
        next(error);
    }
};
