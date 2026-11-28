import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

/**
 * Single-use password reset token. Only the SHA-256 hash is stored, so a
 * leaked database row can't be used to reset a password.
 */
const PasswordResetToken = sequelize.define('PasswordResetToken', {
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
    },
    tokenHash: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true,
    },
    expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
    },
    usedAt: {
        type: DataTypes.DATE,
        allowNull: true,
    },
}, {
    tableName: 'password_reset_tokens',
    timestamps: true,
});

export default PasswordResetToken;
