/**
 * Round 2 schema, safe on a database with data (additive, guarded, one transaction):
 * - password_reset_tokens: only a SHA-256 hash of each token is stored,
 *   with expiresAt and usedAt (single use)
 * - orders.cancelledBy ('customer' | 'admin') and orders.cancelReason
 */

async function tableExists(queryInterface, table, transaction) {
    const tables = await queryInterface.showAllTables({ transaction });
    return tables.map((t) => (typeof t === 'string' ? t : t.tableName)).includes(table);
}

export async function up({ queryInterface, Sequelize, sequelize }) {
    const { DataTypes } = Sequelize;

    await sequelize.transaction(async (transaction) => {
        if (!(await tableExists(queryInterface, 'password_reset_tokens', transaction))) {
            await queryInterface.createTable('password_reset_tokens', {
                id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
                userId: {
                    type: DataTypes.INTEGER, allowNull: false,
                    references: { model: 'users', key: 'id' }, onDelete: 'CASCADE',
                },
                tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
                expiresAt: { type: DataTypes.DATE, allowNull: false },
                usedAt: { type: DataTypes.DATE, allowNull: true },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                updatedAt: { type: DataTypes.DATE, allowNull: false },
            }, { transaction });
            await queryInterface.addIndex('password_reset_tokens', ['userId'], { transaction });
        }

        const orders = await queryInterface.describeTable('orders', { transaction });
        if (!orders.cancelledBy) {
            await queryInterface.addColumn('orders', 'cancelledBy', {
                type: DataTypes.ENUM('customer', 'admin'), allowNull: true,
            }, { transaction });
        }
        if (!orders.cancelReason) {
            await queryInterface.addColumn('orders', 'cancelReason', { type: DataTypes.STRING(255), allowNull: true }, { transaction });
        }
    });
}

export async function down({ queryInterface, sequelize }) {
    await sequelize.transaction(async (transaction) => {
        const orders = await queryInterface.describeTable('orders', { transaction });
        if (orders.cancelReason) await queryInterface.removeColumn('orders', 'cancelReason', { transaction });
        if (orders.cancelledBy) await queryInterface.removeColumn('orders', 'cancelledBy', { transaction });
        await sequelize.query('DROP TYPE IF EXISTS "enum_orders_cancelledBy"', { transaction });
        if (await tableExists(queryInterface, 'password_reset_tokens', transaction)) {
            await queryInterface.dropTable('password_reset_tokens', { transaction });
        }
    });
}
