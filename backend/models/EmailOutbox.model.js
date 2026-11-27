import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

/** A queued email. The worker moves it from pending to sent (or failed after 5 attempts). */
const EmailOutbox = sequelize.define('EmailOutbox', {
    to: { type: DataTypes.STRING(255), allowNull: false },
    subject: { type: DataTypes.STRING(500), allowNull: false },
    html: { type: DataTypes.TEXT, allowNull: false },
    text: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.ENUM('pending', 'sent', 'failed'), allowNull: false, defaultValue: 'pending' },
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    nextAttemptAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    lastError: { type: DataTypes.TEXT, allowNull: true },
    sentAt: { type: DataTypes.DATE, allowNull: true },
}, {
    tableName: 'email_outbox',
    timestamps: true,
    updatedAt: false,
});

export default EmailOutbox;
