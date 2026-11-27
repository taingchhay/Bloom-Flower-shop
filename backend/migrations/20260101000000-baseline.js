/**
 * Baseline: the schema as it existed before migrations were introduced
 * (previously created by sequelize.sync()).
 *
 * Every step is guarded, so on the existing database this is a no-op
 * apart from being recorded as applied. On an empty database it creates
 * the original tables, and the following migrations upgrade them.
 */

async function tableExists(queryInterface, table) {
    const tables = await queryInterface.showAllTables();
    return tables.map((t) => (typeof t === 'string' ? t : t.tableName)).includes(table);
}

export async function up({ queryInterface, Sequelize }) {
    const { DataTypes } = Sequelize;
    const timestamps = {
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false },
    };

    if (!(await tableExists(queryInterface, 'users'))) {
        await queryInterface.createTable('users', {
            id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
            username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
            email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
            password: { type: DataTypes.STRING(255), allowNull: true },
            phone: { type: DataTypes.STRING(20), allowNull: true },
            googleId: { type: DataTypes.STRING(255), allowNull: true, unique: true },
            role: { type: DataTypes.ENUM('customer', 'admin'), allowNull: false, defaultValue: 'customer' },
            ...timestamps,
        });
    } else {
        const users = await queryInterface.describeTable('users');
        if (!users.googleId) {
            await queryInterface.addColumn('users', 'googleId', {
                type: DataTypes.STRING(255), allowNull: true, unique: true,
            });
        }
    }

    if (!(await tableExists(queryInterface, 'flowers'))) {
        await queryInterface.createTable('flowers', {
            id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
            name: { type: DataTypes.STRING(255), allowNull: false },
            description: { type: DataTypes.TEXT, allowNull: true },
            price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
            image: { type: DataTypes.STRING(500), allowNull: true },
            category: {
                type: DataTypes.ENUM('roses', 'sunflowers', 'lilies', 'tulips', 'orchids', 'mixed'),
                allowNull: false,
                defaultValue: 'mixed',
            },
            stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
            ...timestamps,
        });
    }

    if (!(await tableExists(queryInterface, 'carts'))) {
        await queryInterface.createTable('carts', {
            userId: {
                type: DataTypes.INTEGER, allowNull: false, primaryKey: true,
                references: { model: 'users', key: 'id' }, onDelete: 'CASCADE',
            },
            flowerId: {
                type: DataTypes.INTEGER, allowNull: false, primaryKey: true,
                references: { model: 'flowers', key: 'id' }, onDelete: 'CASCADE',
            },
            quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
            unit_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
            added_at: { type: DataTypes.DATE, defaultValue: Sequelize.fn('NOW') },
        });
    }

    if (!(await tableExists(queryInterface, 'shipping_addresses'))) {
        await queryInterface.createTable('shipping_addresses', {
            id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
            userId: {
                type: DataTypes.INTEGER, allowNull: false,
                references: { model: 'users', key: 'id' }, onDelete: 'CASCADE',
            },
            street: { type: DataTypes.STRING(255), allowNull: false },
            city: { type: DataTypes.STRING(100), allowNull: false },
            commune: { type: DataTypes.STRING(100), allowNull: false },
            province: { type: DataTypes.STRING(100), allowNull: false },
            postalCode: { type: DataTypes.STRING(20), allowNull: true },
            country: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'Cambodia' },
            label: { type: DataTypes.STRING(50), allowNull: true },
            ...timestamps,
        });
    }

    if (!(await tableExists(queryInterface, 'orders'))) {
        await queryInterface.createTable('orders', {
            id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
            userId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'users', key: 'id' } },
            shippingAddressId: {
                type: DataTypes.INTEGER, allowNull: false,
                references: { model: 'shipping_addresses', key: 'id' },
            },
            paymentMethod: { type: DataTypes.ENUM('qr_code', 'credit_card', 'cash_on_delivery'), allowNull: false },
            paymentStatus: { type: DataTypes.ENUM('pending', 'completed', 'failed'), defaultValue: 'pending' },
            orderStatus: {
                type: DataTypes.ENUM('processing', 'shipped', 'delivered', 'cancelled'),
                defaultValue: 'processing',
            },
            subtotal: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
            shippingFee: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
            tax: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
            total: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
            ...timestamps,
        });
    }

    if (!(await tableExists(queryInterface, 'order_items'))) {
        await queryInterface.createTable('order_items', {
            id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
            orderId: { type: DataTypes.INTEGER, references: { model: 'orders', key: 'id' } },
            flowerId: { type: DataTypes.INTEGER, references: { model: 'flowers', key: 'id' } },
            quantity: { type: DataTypes.INTEGER, allowNull: false },
            unitPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
            totalPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        });
    }
}

export async function down() {
    // Intentionally does nothing: undoing the baseline would drop every table.
    console.log('Baseline migration is not reversible (it would drop all data). Skipping.');
}
