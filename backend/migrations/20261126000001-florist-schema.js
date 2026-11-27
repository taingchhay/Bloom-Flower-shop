/**
 * Florist schema upgrade. Safe to run on a database with data:
 * every column is added only if missing, new columns are nullable or
 * have defaults, and existing rows are backfilled. Runs in one
 * transaction, so a failure leaves the database unchanged.
 *
 * - flowers: isActive, isFeatured, stemCount, colors, size, careInstructions, occasions
 * - shipping_addresses: recipientName, recipientPhone, deletedAt (soft delete)
 * - orders: fulfillmentMethod, addressSnapshot, deliveryDate, deliverySlot,
 *   cardMessage, paymentReference, paidAt, shippedAt, deliveredAt, cancelledAt;
 *   shippingAddressId becomes nullable (pickup orders);
 *   orderStatus enum moves to the florist workflow:
 *     processing → placed (or confirmed if payment is completed)
 *     shipped    → out_for_delivery
 *     delivered  → delivered
 *     cancelled  → cancelled
 * - order_items: flowerName, flowerImage (snapshots, backfilled)
 *
 * Pre-flight: the enum type of orders."orderStatus" is looked up in pg_type;
 * if the column is missing or not an enum the migration stops before any change.
 */

import { requireOrderStatusEnum } from './helpers.js';

const NEW_STATUSES = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
const OLD_STATUSES = ['processing', 'shipped', 'delivered', 'cancelled'];
const ENUM_NAME = 'enum_orders_orderStatus'; // Sequelize's name for the model's enum

async function addColumnIfMissing(queryInterface, table, column, spec, transaction) {
    const desc = await queryInterface.describeTable(table, { transaction });
    if (!desc[column]) {
        await queryInterface.addColumn(table, column, spec, { transaction });
    }
}

async function removeColumnIfPresent(queryInterface, table, column, transaction) {
    const desc = await queryInterface.describeTable(table, { transaction });
    if (desc[column]) {
        await queryInterface.removeColumn(table, column, { transaction });
    }
}

/**
 * Swap the status enum for a new set of values. currentType is the type name
 * found in the catalog (normally enum_orders_orderStatus, but we never assume).
 */
async function replaceStatusEnum(sequelize, transaction, currentType, values, mappingSql, defaultValue) {
    const q = (sql) => sequelize.query(sql, { transaction });
    await q(`ALTER TABLE "orders" ALTER COLUMN "orderStatus" DROP DEFAULT`);
    await q(`ALTER TABLE "orders" ALTER COLUMN "orderStatus" TYPE VARCHAR(32) USING "orderStatus"::text`);
    await q(mappingSql);
    await q(`DROP TYPE IF EXISTS "${currentType}"`);
    await q(`DROP TYPE IF EXISTS "${ENUM_NAME}"`);
    await q(`CREATE TYPE "${ENUM_NAME}" AS ENUM (${values.map((v) => `'${v}'`).join(', ')})`);
    await q(`ALTER TABLE "orders" ALTER COLUMN "orderStatus" TYPE "${ENUM_NAME}" USING "orderStatus"::"${ENUM_NAME}"`);
    await q(`ALTER TABLE "orders" ALTER COLUMN "orderStatus" SET DEFAULT '${defaultValue}'`);
}

export async function up({ queryInterface, Sequelize, sequelize }) {
    const { DataTypes } = Sequelize;

    await sequelize.transaction(async (transaction) => {
        // Pre-flight: find the real enum type before changing anything
        const statusType = await requireOrderStatusEnum(sequelize, transaction);

        const add = (table, column, spec) => addColumnIfMissing(queryInterface, table, column, spec, transaction);

        // flowers
        await add('flowers', 'isActive', { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true });
        await add('flowers', 'isFeatured', { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });
        await add('flowers', 'stemCount', { type: DataTypes.INTEGER, allowNull: true });
        await add('flowers', 'colors', { type: DataTypes.STRING(255), allowNull: true });
        await add('flowers', 'size', { type: DataTypes.STRING(100), allowNull: true });
        await add('flowers', 'careInstructions', { type: DataTypes.TEXT, allowNull: true });
        await add('flowers', 'occasions', { type: DataTypes.STRING(255), allowNull: true });

        // shipping_addresses
        await add('shipping_addresses', 'recipientName', { type: DataTypes.STRING(100), allowNull: true });
        await add('shipping_addresses', 'recipientPhone', { type: DataTypes.STRING(30), allowNull: true });
        await add('shipping_addresses', 'deletedAt', { type: DataTypes.DATE, allowNull: true });

        // orders
        const ordersDesc = await queryInterface.describeTable('orders', { transaction });
        if (!ordersDesc.fulfillmentMethod) {
            await queryInterface.addColumn('orders', 'fulfillmentMethod', {
                type: DataTypes.ENUM('delivery', 'pickup'), allowNull: false, defaultValue: 'delivery',
            }, { transaction });
        }
        await add('orders', 'addressSnapshot', { type: DataTypes.JSONB, allowNull: true });
        await add('orders', 'deliveryDate', { type: DataTypes.DATEONLY, allowNull: true });
        await add('orders', 'deliverySlot', { type: DataTypes.STRING(20), allowNull: true });
        await add('orders', 'cardMessage', { type: DataTypes.STRING(200), allowNull: true });
        await add('orders', 'paymentReference', { type: DataTypes.STRING(100), allowNull: true });
        await add('orders', 'paidAt', { type: DataTypes.DATE, allowNull: true });
        await add('orders', 'shippedAt', { type: DataTypes.DATE, allowNull: true });
        await add('orders', 'deliveredAt', { type: DataTypes.DATE, allowNull: true });
        await add('orders', 'cancelledAt', { type: DataTypes.DATE, allowNull: true });

        await sequelize.query(`ALTER TABLE "orders" ALTER COLUMN "shippingAddressId" DROP NOT NULL`, { transaction });

        // Status enum: only convert if still on the old values
        if (statusType.labels.includes('processing')) {
            await replaceStatusEnum(sequelize, transaction, statusType.typeName, NEW_STATUSES, `
                UPDATE "orders" SET "orderStatus" = CASE
                    WHEN "orderStatus" = 'processing' AND "paymentStatus" = 'completed' THEN 'confirmed'
                    WHEN "orderStatus" = 'processing' THEN 'placed'
                    WHEN "orderStatus" = 'shipped' THEN 'out_for_delivery'
                    ELSE "orderStatus" END`, 'placed');
        }

        // Backfill address snapshots for existing orders
        await sequelize.query(`
            UPDATE "orders" o SET "addressSnapshot" = jsonb_build_object(
                'label', a."label", 'street', a."street", 'commune', a."commune", 'city', a."city",
                'province', a."province", 'postalCode', a."postalCode", 'country', a."country")
            FROM "shipping_addresses" a
            WHERE o."shippingAddressId" = a."id" AND o."addressSnapshot" IS NULL`, { transaction });

        // order_items snapshots
        await add('order_items', 'flowerName', { type: DataTypes.STRING(255), allowNull: true });
        await add('order_items', 'flowerImage', { type: DataTypes.STRING(500), allowNull: true });
        await sequelize.query(`
            UPDATE "order_items" i SET "flowerName" = f."name", "flowerImage" = f."image"
            FROM "flowers" f WHERE i."flowerId" = f."id" AND i."flowerName" IS NULL`, { transaction });
    });
}

export async function down({ queryInterface, sequelize }) {
    await sequelize.transaction(async (transaction) => {
        const remove = (table, column) => removeColumnIfPresent(queryInterface, table, column, transaction);

        const statusType = await requireOrderStatusEnum(sequelize, transaction);
        if (statusType.labels.includes('placed')) {
            await replaceStatusEnum(sequelize, transaction, statusType.typeName, OLD_STATUSES, `
                UPDATE "orders" SET "orderStatus" = CASE
                    WHEN "orderStatus" IN ('placed', 'confirmed', 'preparing') THEN 'processing'
                    WHEN "orderStatus" = 'out_for_delivery' THEN 'shipped'
                    ELSE "orderStatus" END`, 'processing');
        }

        for (const column of ['flowerName', 'flowerImage']) await remove('order_items', column);
        for (const column of ['addressSnapshot', 'deliveryDate', 'deliverySlot', 'cardMessage',
            'paymentReference', 'paidAt', 'shippedAt', 'deliveredAt', 'cancelledAt', 'fulfillmentMethod']) {
            await remove('orders', column);
        }
        await sequelize.query(`DROP TYPE IF EXISTS "enum_orders_fulfillmentMethod"`, { transaction });
        // shippingAddressId stays nullable: pickup orders have no address and
        // forcing NOT NULL back would fail on them.
        for (const column of ['recipientName', 'recipientPhone', 'deletedAt']) await remove('shipping_addresses', column);
        for (const column of ['isActive', 'isFeatured', 'stemCount', 'colors', 'size', 'careInstructions', 'occasions']) {
            await remove('flowers', column);
        }
    });
}
