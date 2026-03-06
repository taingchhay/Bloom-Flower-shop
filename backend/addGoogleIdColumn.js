/**
 * Migration: Add googleId column to users table
 *
 * Run once with: node addGoogleIdColumn.js
 */

import sequelize from './config/sequelize.js';
import { QueryInterface, DataTypes } from 'sequelize';

async function migrate() {
    const queryInterface = sequelize.getQueryInterface();

    try {
        await sequelize.authenticate();
        console.log('✅ Connected to database');

        // Check if column already exists
        const tableDesc = await queryInterface.describeTable('users');

        if (tableDesc.googleId) {
            console.log('ℹ️  Column "googleId" already exists — skipping');
            return;
        }

        await queryInterface.addColumn('users', 'googleId', {
            type: DataTypes.STRING(255),
            allowNull: true,
            unique: true,
            defaultValue: null,
            comment: 'Google OAuth subject ID',
        });

        console.log('✅ Added "googleId" column to users table');
    } catch (error) {
        console.error('❌ Migration failed:', error.message);
        process.exit(1);
    } finally {
        await sequelize.close();
    }
}

migrate();
