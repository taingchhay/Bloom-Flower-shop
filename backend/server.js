/**
 * Flower Shop Backend Server
 *
 * This is the main server file that sets up the Express application,
 * configures middleware, connects to the database, and defines routes.
 *
 * Features:
 * - Express.js web framework
 * - PostgreSQL database with Sequelize ORM
 * - JWT authentication
 * - CORS enabled for frontend integration
 * - Security middleware (Helmet)
 * - Request logging (Morgan)
 * - Error handling
 *
 * @author Flower Shop Team
 * @version 2.0.0
 */

import express from 'express';
import morgan from 'morgan';
import helmet from 'helmet';
import dotenv from 'dotenv';
import cors from 'cors';

// Import database connection and models
import sequelize from './config/sequelize.js';

// Import middleware
import { activityLogger } from './middleware/activityLogger.js';

// Import routes
import authRoutes from './routes/auth.routes.js';
import flowerRoutes from './routes/flower.routes.js';
import cartRoutes from './routes/cart.routes.js';
import shippingAddressRoutes from './routes/shippingAddress.routes.js';
import orderRoutes from './routes/order.routes.js';
import adminRoutes from './routes/admin.routes.js';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3000;
const app = express();

// Middleware
app.use(express.json());

// CORS — allow any localhost origin so Vite can run on any free port
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    // Allow any localhost / 127.0.0.1 port during development
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    callback(new Error(`CORS policy: origin ${origin} not allowed`));
  },
  credentials: true,
}));

// Helmet — use same-origin-allow-popups so Google OAuth popup can
// communicate back to the parent window via postMessage
app.use(helmet({
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
}));

app.use(activityLogger); // structured activity logging

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/flower', flowerRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/shipping-addresses', shippingAddressRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

// Database connection and server startup
async function startServer() {
    try {
        // Test database connection
        await sequelize.authenticate();
        console.log('✅ Database connection established successfully');

        // Sync models with database
        await sequelize.sync();
        console.log('✅ Database models synced');

        // Start server
        app.listen(PORT, () => {
            console.log(`🚀 Server is running on http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
}

// Start the server
startServer();