import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

/**
 * A stored image upload. "pending" until a product is saved with it;
 * pending uploads older than a threshold are removed by uploads:cleanup.
 */
const Upload = sequelize.define('Upload', {
    key: { type: DataTypes.STRING(500), allowNull: false },
    url: { type: DataTypes.STRING(500), allowNull: false, unique: true },
    driver: { type: DataTypes.STRING(20), allowNull: false },
    status: { type: DataTypes.ENUM('pending', 'attached'), allowNull: false, defaultValue: 'pending' },
    attachedAt: { type: DataTypes.DATE, allowNull: true },
}, {
    tableName: 'uploads',
    timestamps: true,
    updatedAt: false,
});

export default Upload;
