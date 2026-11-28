/**
 * users.tokenVersion — part of every session JWT. Incrementing it (password
 * reset/change, role change, "log out of all devices") makes every existing
 * session token invalid. Additive and safe on existing data (default 0).
 */

export async function up({ queryInterface, Sequelize }) {
    const users = await queryInterface.describeTable('users');
    if (!users.tokenVersion) {
        await queryInterface.addColumn('users', 'tokenVersion', {
            type: Sequelize.DataTypes.INTEGER, allowNull: false, defaultValue: 0,
        });
    }
}

export async function down({ queryInterface }) {
    const users = await queryInterface.describeTable('users');
    if (users.tokenVersion) await queryInterface.removeColumn('users', 'tokenVersion');
}
