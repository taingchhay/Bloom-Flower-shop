import { DataTypes } from "sequelize";
import sequelize from "../config/sequelize.js";

/**
 * Florist workflow:
 *   placed → confirmed (payment verified) → preparing → out_for_delivery → delivered
 *   any non-final status → cancelled (stock is restored)
 * For pickup orders "out_for_delivery" is shown as "Ready for pickup".
 */
export const ORDER_STATUSES = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
export const PAYMENT_STATUSES = ['pending', 'completed', 'failed'];
export const FULFILLMENT_METHODS = ['delivery', 'pickup'];

const Order = sequelize.define('Order', {
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
        model: 'users',
        key: 'id'
        }
    },
    shippingAddressId: {
        type: DataTypes.INTEGER,
        allowNull: true, // null for pickup orders
        references: {
        model: 'shipping_addresses',
        key: 'id'
        }
    },
    fulfillmentMethod: {
        type: DataTypes.ENUM(...FULFILLMENT_METHODS),
        allowNull: false,
        defaultValue: 'delivery'
    },
    // Copy of the address at purchase time, so history never changes
    addressSnapshot: {
        type: DataTypes.JSONB,
        allowNull: true
    },
    deliveryDate: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    deliverySlot: {
        type: DataTypes.STRING(20),
        allowNull: true
    },
    cardMessage: {
        type: DataTypes.STRING(200),
        allowNull: true
    },
    paymentMethod: {
        type: DataTypes.ENUM('qr_code', 'credit_card', 'cash_on_delivery'),
        allowNull: false
    },
    paymentStatus: {
        type: DataTypes.ENUM(...PAYMENT_STATUSES),
        defaultValue: 'pending'
    },
    // Optional bank transaction reference entered by the customer
    paymentReference: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    orderStatus: {
        type: DataTypes.ENUM(...ORDER_STATUSES),
        defaultValue: 'placed'
    },
    subtotal: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    shippingFee: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    tax: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    total: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    paidAt: { type: DataTypes.DATE, allowNull: true },
    shippedAt: { type: DataTypes.DATE, allowNull: true },
    deliveredAt: { type: DataTypes.DATE, allowNull: true },
    cancelledAt: { type: DataTypes.DATE, allowNull: true },
    cancelledBy: { type: DataTypes.ENUM('customer', 'admin'), allowNull: true },
    cancelReason: { type: DataTypes.STRING(255), allowNull: true },
}, {
        tableName: 'orders',
        timestamps: true
});

export default Order;
