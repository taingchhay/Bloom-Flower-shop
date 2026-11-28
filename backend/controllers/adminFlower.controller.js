import { Op } from 'sequelize';
import models from '../models/index.js';
import { removeImageIfUnused, markUploadAttached } from '../services/storage/cleanup.js';

const FIELDS = ['name', 'description', 'price', 'stock', 'image', 'category', 'isActive', 'isFeatured',
    'stemCount', 'colors', 'size', 'careInstructions', 'occasions'];

const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

/** @route GET /api/admin/flowers — includes archived (inactive) flowers */
export const getAllFlowers = async (req, res, next) => {
    try {
        const { search, status } = req.validated.query;
        const where = {};
        if (status === 'active') where.isActive = true;
        if (status === 'archived') where.isActive = false;
        if (search) where.name = { [Op.iLike]: `%${search}%` };

        const flowers = await models.Flower.findAll({ where, order: [['isActive', 'DESC'], ['name', 'ASC']] });
        res.status(200).json({ success: true, data: flowers });
    } catch (error) {
        next(error);
    }
};

/** @route POST /api/admin/flowers */
export const addFlower = async (req, res, next) => {
    try {
        const newFlower = await models.Flower.create(pick(req.body));
        await markUploadAttached(newFlower.image);
        res.status(201).json({ success: true, data: newFlower });
    } catch (error) {
        next(error);
    }
};

/** @route PUT /api/admin/flowers/:id */
export const updateFlower = async (req, res, next) => {
    try {
        const flower = await models.Flower.findByPk(req.params.id);
        if (!flower) {
            return res.status(404).json({ success: false, message: 'Flower not found' });
        }
        const previousImage = flower.image;
        await flower.update(pick(req.body));
        await markUploadAttached(flower.image);
        res.status(200).json({ success: true, data: flower });
        // Replaced or cleared image: delete the old upload if nothing uses it any more
        if (previousImage && previousImage !== flower.image) await removeImageIfUnused(previousImage);
    } catch (error) {
        next(error);
    }
};

/** @route PATCH /api/admin/flowers/:id/stock  {stock} — inline stock edit */
export const updateStock = async (req, res, next) => {
    try {
        const flower = await models.Flower.findByPk(req.params.id);
        if (!flower) return res.status(404).json({ success: false, message: 'Flower not found' });
        await flower.update({ stock: req.body.stock });
        res.json({ success: true, data: flower });
    } catch (error) {
        next(error);
    }
};

/**
 * @route DELETE /api/admin/flowers/:id
 * Archives the flower (isActive = false): it disappears from the shop
 * and from carts, but order history keeps pointing at it.
 */
export const deleteFlower = async (req, res, next) => {
    try {
        const flower = await models.Flower.findByPk(req.params.id);
        if (!flower) {
            return res.status(404).json({ success: false, message: 'Flower not found' });
        }
        await models.sequelize.transaction(async (transaction) => {
            await flower.update({ isActive: false, isFeatured: false }, { transaction });
            await models.Cart.destroy({ where: { flowerId: flower.id }, transaction });
        });
        res.status(200).json({ success: true, message: 'Flower archived', data: flower });
    } catch (error) {
        next(error);
    }
};
