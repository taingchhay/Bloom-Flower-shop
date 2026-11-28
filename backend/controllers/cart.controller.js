import models from '../models/index.js';
import { calculateTotals } from '../services/pricing.js';
import { HttpError } from '../middleware/errorHandler.js';

const { Cart, Flower } = models;

const MAX_QUANTITY = 99;

/**
 * Cart contents priced from current DB prices, plus a server-computed
 * quote for the requested fulfillment method (display only; the order
 * is re-priced when it is placed).
 */
async function buildCart(userId, fulfillmentMethod = 'delivery') {
    const rows = await Cart.findAll({
        where: { userId },
        include: { model: Flower, as: 'flower' },
        order: [['added_at', 'ASC']],
    });

    const items = rows.map((row) => {
        const flower = row.flower;
        const available = Boolean(flower?.isActive) && flower.stock > 0;
        return {
            flowerId: row.flowerId,
            quantity: row.quantity,
            available,
            flower: flower && {
                id: flower.id, name: flower.name, price: flower.price, image: flower.image,
                stock: flower.stock, colors: flower.colors, category: flower.category, isActive: flower.isActive,
            },
        };
    });

    const priced = items.filter((i) => i.available).map((i) => ({ price: i.flower.price, quantity: i.quantity }));
    const totals = calculateTotals(priced, { fulfillmentMethod });
    delete totals.lines;

    return {
        items,
        summary: {
            itemCount: items.length,
            totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
            fulfillmentMethod,
            ...totals,
        },
    };
}

async function findSellableFlower(flowerId) {
    const flower = await Flower.findByPk(flowerId);
    if (!flower || !flower.isActive) throw new HttpError(404, 'This flower is no longer available');
    if (flower.stock < 1) throw new HttpError(409, `${flower.name} is out of stock`);
    return flower;
}

/** @route GET /api/cart?fulfillment=delivery|pickup */
export const getCart = async (req, res, next) => {
    try {
        res.json({ success: true, data: await buildCart(req.user.id, req.validated.query.fulfillment) });
    } catch (error) {
        next(error);
    }
};

/** @route GET /api/cart/count → total quantity */
export const getCartCount = async (req, res, next) => {
    try {
        const total = await Cart.sum('quantity', { where: { userId: req.user.id } });
        res.json({ success: true, data: total || 0 });
    } catch (error) {
        next(error);
    }
};

/**
 * @route POST /api/cart  {flowerId, quantity}
 * Adds to an existing line (upsert); quantity is capped at stock.
 */
export const addToCart = async (req, res, next) => {
    try {
        const { flowerId, quantity } = req.body;
        const flower = await findSellableFlower(flowerId);

        const existing = await Cart.findOne({ where: { userId: req.user.id, flowerId } });
        const wanted = (existing?.quantity || 0) + quantity;
        const finalQuantity = Math.min(wanted, flower.stock, MAX_QUANTITY);

        if (existing) {
            await existing.update({ quantity: finalQuantity, unit_price: flower.price });
        } else {
            await Cart.create({ userId: req.user.id, flowerId, quantity: finalQuantity, unit_price: flower.price });
        }

        res.status(200).json({
            success: true,
            message: finalQuantity < wanted
                ? `Only ${finalQuantity} available — your cart has the maximum`
                : 'Added to cart',
            capped: finalQuantity < wanted,
            data: await buildCart(req.user.id),
        });
    } catch (error) {
        next(error);
    }
};

/** @route PATCH /api/cart/:flowerId  {quantity} */
export const updateCartItem = async (req, res, next) => {
    try {
        const { flowerId } = req.params;
        const row = await Cart.findOne({ where: { userId: req.user.id, flowerId } });
        if (!row) throw new HttpError(404, 'Item is not in your cart');

        const flower = await findSellableFlower(flowerId);
        const quantity = Math.min(req.body.quantity, flower.stock, MAX_QUANTITY);
        await row.update({ quantity, unit_price: flower.price });

        res.json({
            success: true,
            capped: quantity < req.body.quantity,
            message: quantity < req.body.quantity ? `Only ${quantity} available` : 'Cart updated',
            data: await buildCart(req.user.id),
        });
    } catch (error) {
        next(error);
    }
};

/** @route DELETE /api/cart/:flowerId */
export const removeCartItem = async (req, res, next) => {
    try {
        await Cart.destroy({ where: { userId: req.user.id, flowerId: req.params.flowerId } });
        res.json({ success: true, message: 'Removed from cart', data: await buildCart(req.user.id) });
    } catch (error) {
        next(error);
    }
};

/** @route DELETE /api/cart */
export const clearCart = async (req, res, next) => {
    try {
        await Cart.destroy({ where: { userId: req.user.id } });
        res.json({ success: true, message: 'Cart cleared', data: await buildCart(req.user.id) });
    } catch (error) {
        next(error);
    }
};
