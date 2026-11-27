import models from '../models/index.js';

const FIELDS = ['label', 'recipientName', 'recipientPhone', 'street', 'commune', 'city', 'province', 'postalCode', 'country'];

const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

/** @route GET /api/shipping-addresses */
export const getShippingAddresses = async (req, res, next) => {
    try {
        const shippingAddresses = await models.ShippingAddress.findAll({
            where: { userId: req.user.id },
            order: [['createdAt', 'ASC']],
        });
        res.status(200).json({ success: true, data: shippingAddresses });
    } catch (error) {
        next(error);
    }
};

/** @route POST /api/shipping-addresses */
export const createShippingAddress = async (req, res, next) => {
    try {
        const address = await models.ShippingAddress.create({ ...pick(req.body), userId: req.user.id });
        res.status(201).json({ success: true, message: 'Address saved', data: address });
    } catch (error) {
        next(error);
    }
};

/** @route PUT /api/shipping-addresses/:id (own addresses only) */
export const updateShippingAddress = async (req, res, next) => {
    try {
        const address = await models.ShippingAddress.findOne({ where: { id: req.params.id, userId: req.user.id } });
        if (!address) return res.status(404).json({ success: false, message: 'Address not found' });
        await address.update(pick(req.body));
        res.json({ success: true, message: 'Address updated', data: address });
    } catch (error) {
        next(error);
    }
};

/**
 * @route DELETE /api/shipping-addresses/:id (own addresses only)
 * Soft delete: past orders keep their address snapshot.
 */
export const deleteShippingAddress = async (req, res, next) => {
    try {
        const rowAffected = await models.ShippingAddress.destroy({ where: { id: req.params.id, userId: req.user.id } });
        if (rowAffected === 0) {
            return res.status(404).json({ success: false, message: 'Address not found' });
        }
        res.status(200).json({ success: true, message: 'Address deleted' });
    } catch (error) {
        next(error);
    }
};
