/**
 * Flower Model - Product Catalog
 *
 * Database Table: flowers
 *
 * Business Rules:
 * - Prices are positive, stock is a non-negative integer
 * - Products are never hard-deleted once they may appear in orders;
 *   they are archived with isActive = false (hidden from the shop,
 *   kept for order history)
 * - isFeatured products appear on the home page
 */

import { DataTypes } from 'sequelize';
import sequelize from '../config/sequelize.js';

export const FLOWER_CATEGORIES = ['roses', 'sunflowers', 'lilies', 'tulips', 'orchids', 'mixed'];
export const FLOWER_OCCASIONS = ['birthday', 'anniversary', 'sympathy', 'congratulations', 'love', 'thank-you', 'get-well'];

const Flower = sequelize.define('Flower', {
    name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        comment: 'Display name of the flower product'
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Detailed description of the flower product'
    },
    price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        comment: 'Current selling price in store currency'
    },
    image: {
        type: DataTypes.STRING(500),
        allowNull: true,
        comment: 'URL or path to the main product image'
    },
    category: {
        type: DataTypes.ENUM(...FLOWER_CATEGORIES),
        allowNull: false,
        defaultValue: 'mixed',
        comment: 'Product category for organization and filtering'
    },
    stock: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Available inventory quantity'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        comment: 'false = archived: hidden from the shop, kept for order history'
    },
    isFeatured: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Shown in the home page "Featured" section'
    },
    stemCount: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Number of stems in the arrangement'
    },
    colors: {
        type: DataTypes.STRING(255),
        allowNull: true,
        comment: 'Main colours, free text (e.g. "Blush pink, white")'
    },
    size: {
        type: DataTypes.STRING(100),
        allowNull: true,
        comment: 'Approximate size, e.g. "approx. 40 × 30 cm"'
    },
    careInstructions: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'How to care for the flowers'
    },
    occasions: {
        type: DataTypes.STRING(255),
        allowNull: true,
        comment: 'Comma-separated occasion slugs (see FLOWER_OCCASIONS)'
    },
}, {
    tableName: 'flowers',
    timestamps: true,
});

export default Flower;
