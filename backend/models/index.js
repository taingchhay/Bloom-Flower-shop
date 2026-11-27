/**
 * Models Index - Associations
 *
 * Models: User, Flower, Cart, ShippingAddress, Order, OrderItem
 * Relationships:
 * - User <-> Flower (Many-to-Many through Cart)
 * - Cart belongs to User and Flower
 * - User has many ShippingAddresses and Orders
 * - Order has many OrderItems; OrderItem belongs to Flower
 */

import sequelize from '../config/sequelize.js';
import User from './User.model.js';
import Flower from './Flower.model.js';
import Cart from './Cart.model.js';
import ShippingAddress from './ShippingAddress.model.js';
import Order from './Order.model.js';
import OrderItem from './OrderItem.model.js';
import PasswordResetToken from './PasswordResetToken.model.js';
import Upload from './Upload.model.js';
import EmailOutbox from './EmailOutbox.model.js';

/**
 * Many-to-Many: User ↔ Flower (through Cart)
 */
User.belongsToMany(Flower, {
  through: Cart,
  foreignKey: 'userId',
  otherKey: 'flowerId',
  as: 'cartItems'
});

Flower.belongsToMany(User, {
  through: Cart,
  foreignKey: 'flowerId',
  otherKey: 'userId',
  as: 'inCarts'
});

/**
 * One-to-Many: User → Cart
 */
User.hasMany(Cart, {
  foreignKey: 'userId',
  as: 'cartEntries',
  onDelete: 'CASCADE'
});
Cart.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

/**
 * One-to-Many: Flower → Cart
 */
Flower.hasMany(Cart, {
  foreignKey: 'flowerId',
  as: 'cartEntries',
  onDelete: 'CASCADE'
});
Cart.belongsTo(Flower, {
  foreignKey: 'flowerId',
  as: 'flower'
});

User.hasMany(ShippingAddress, { foreignKey: 'userId', as: 'shippingAddresses' });
ShippingAddress.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Order, { foreignKey: 'userId' });
Order.belongsTo(User, { foreignKey: 'userId' });
Order.belongsTo(ShippingAddress, { foreignKey: 'shippingAddressId' });
Order.hasMany(OrderItem, { foreignKey: 'orderId' });

OrderItem.belongsTo(Order, { foreignKey: 'orderId' });
OrderItem.belongsTo(Flower, { foreignKey: 'flowerId' });
Flower.hasMany(OrderItem, { foreignKey: 'flowerId' });

User.hasMany(PasswordResetToken, { foreignKey: 'userId', onDelete: 'CASCADE' });
PasswordResetToken.belongsTo(User, { foreignKey: 'userId' });

/**
 * Export active models
 */
const models = {
  sequelize,
  User,
  Flower,
  Cart,
  ShippingAddress,
  Order,
  OrderItem,
  PasswordResetToken,
  Upload,
  EmailOutbox
};

export default models;