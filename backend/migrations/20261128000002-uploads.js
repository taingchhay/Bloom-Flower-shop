/**
 * uploads — every admin image upload, so files that were uploaded but never
 * saved on a product can be cleaned up (npm run uploads:cleanup).
 * status: pending (uploaded, not used yet) | attached (used by a product).
 * New table only; safe on existing data.
 */

export async function up({ queryInterface, Sequelize }) {
    const { DataTypes } = Sequelize;
    const tables = (await queryInterface.showAllTables()).map((t) => (typeof t === 'string' ? t : t.tableName));
    if (tables.includes('uploads')) return;

    await queryInterface.createTable('uploads', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        key: { type: DataTypes.STRING(500), allowNull: false },
        url: { type: DataTypes.STRING(500), allowNull: false },
        driver: { type: DataTypes.STRING(20), allowNull: false },
        status: { type: DataTypes.ENUM('pending', 'attached'), allowNull: false, defaultValue: 'pending' },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        attachedAt: { type: DataTypes.DATE, allowNull: true },
    });
    await queryInterface.addIndex('uploads', ['url'], { unique: true });
    await queryInterface.addIndex('uploads', ['status', 'createdAt']);
}

export async function down({ queryInterface, sequelize }) {
    await queryInterface.dropTable('uploads');
    await sequelize.query('DROP TYPE IF EXISTS "enum_uploads_status"');
}
