/**
 * email_outbox — emails are queued here (in the same transaction as the
 * change that triggers them) and delivered by the background worker with
 * retries. New table only; safe on existing data.
 */

export async function up({ queryInterface, Sequelize }) {
    const { DataTypes } = Sequelize;
    const tables = (await queryInterface.showAllTables()).map((t) => (typeof t === 'string' ? t : t.tableName));
    if (tables.includes('email_outbox')) return;

    await queryInterface.createTable('email_outbox', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        to: { type: DataTypes.STRING(255), allowNull: false },
        subject: { type: DataTypes.STRING(500), allowNull: false },
        html: { type: DataTypes.TEXT, allowNull: false },
        text: { type: DataTypes.TEXT, allowNull: false },
        status: { type: DataTypes.ENUM('pending', 'sent', 'failed'), allowNull: false, defaultValue: 'pending' },
        attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        nextAttemptAt: { type: DataTypes.DATE, allowNull: false },
        lastError: { type: DataTypes.TEXT, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        sentAt: { type: DataTypes.DATE, allowNull: true },
    });
    await queryInterface.addIndex('email_outbox', ['status', 'nextAttemptAt']);
}

export async function down({ queryInterface, sequelize }) {
    await queryInterface.dropTable('email_outbox');
    await sequelize.query('DROP TYPE IF EXISTS "enum_email_outbox_status"');
}
