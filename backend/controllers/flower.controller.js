import { Op } from 'sequelize';
import models from '../models/index.js';
import { FLOWER_CATEGORIES } from '../models/Flower.model.js';

const { sequelize, Flower } = models;

const SORTS = {
    newest: [['createdAt', 'DESC']],
    'price-asc': [['price', 'ASC']],
    'price-desc': [['price', 'DESC']],
    name: [['name', 'ASC']],
};

const PUBLIC_ATTRIBUTES = { exclude: ['isActive'] };

/** Best sellers from paid, non-cancelled orders; used when nothing is flagged featured. */
async function bestSellerIds(limit) {
    const rows = await sequelize.query(`
        SELECT i."flowerId", SUM(i.quantity) AS units
        FROM order_items i
        JOIN orders o ON o.id = i."orderId"
        JOIN flowers f ON f.id = i."flowerId"
        WHERE o."paymentStatus" = 'completed' AND o."orderStatus" <> 'cancelled' AND f."isActive" = true
        GROUP BY i."flowerId"
        ORDER BY units DESC
        LIMIT :limit`, { replacements: { limit }, type: sequelize.QueryTypes.SELECT });
    return rows.map((r) => r.flowerId);
}

async function featuredFlowers(limit) {
    const flagged = await Flower.findAll({
        where: { isActive: true, isFeatured: true },
        order: [['updatedAt', 'DESC']],
        limit,
        attributes: PUBLIC_ATTRIBUTES,
    });
    if (flagged.length > 0) return flagged;

    const ids = await bestSellerIds(limit);
    const best = ids.length
        ? (await Flower.findAll({ where: { id: ids }, attributes: PUBLIC_ATTRIBUTES }))
            .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        : [];
    if (best.length >= limit) return best;

    const newest = await Flower.findAll({
        where: { isActive: true, id: { [Op.notIn]: ids.length ? ids : [0] } },
        order: [['createdAt', 'DESC']],
        limit: limit - best.length,
        attributes: PUBLIC_ATTRIBUTES,
    });
    return [...best, ...newest];
}

/**
 * @route GET /api/flowers?category=&search=&sort=&page=&limit=&featured=
 * Only active (non-archived) flowers are returned.
 */
export const getAllFlowers = async (req, res, next) => {
    try {
        const { category, search, sort, page, limit, featured } = req.validated.query;

        if (featured) {
            const data = await featuredFlowers(limit);
            return res.json({ success: true, data, pagination: { page: 1, limit, total: data.length, pages: 1 } });
        }

        const where = { isActive: true };
        if (category) where.category = category;
        if (search) {
            where[Op.or] = [
                { name: { [Op.iLike]: `%${search}%` } },
                { description: { [Op.iLike]: `%${search}%` } },
                { colors: { [Op.iLike]: `%${search}%` } },
            ];
        }

        const { rows, count } = await Flower.findAndCountAll({
            where,
            order: [...(SORTS[sort] || SORTS.newest), ['id', 'ASC']],
            limit,
            offset: (page - 1) * limit,
            attributes: PUBLIC_ATTRIBUTES,
        });

        res.json({
            success: true,
            data: rows,
            pagination: { page, limit, total: count, pages: Math.max(1, Math.ceil(count / limit)) },
        });
    } catch (error) {
        next(error);
    }
};

/** @route GET /api/flowers/categories → categories with active product counts */
export const getCategories = async (req, res, next) => {
    try {
        const rows = await Flower.findAll({
            where: { isActive: true },
            attributes: ['category', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
            group: ['category'],
            raw: true,
        });
        const counts = Object.fromEntries(rows.map((r) => [r.category, Number(r.count)]));
        res.json({ success: true, data: FLOWER_CATEGORIES.map((slug) => ({ slug, count: counts[slug] || 0 })) });
    } catch (error) {
        next(error);
    }
};

/** @route GET /api/flowers/:id (active only) */
export const getFlowerById = async (req, res, next) => {
    try {
        const flower = await Flower.findOne({
            where: { id: req.params.id, isActive: true },
            attributes: PUBLIC_ATTRIBUTES,
        });
        if (!flower) return res.status(404).json({ success: false, message: 'Flower not found' });
        res.json({ success: true, data: flower });
    } catch (error) {
        next(error);
    }
};
