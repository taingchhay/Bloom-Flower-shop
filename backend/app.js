/**
 * Express application (no network listener — see server.js).
 * Exported separately so tests can drive it with supertest.
 */

import { isProduction, trustProxySetting, resolvePorts } from './config/env.js';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import sequelize from './config/sequelize.js';

import { activityLogger } from './middleware/activityLogger.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { verifyCsrf } from './middleware/csrf.js';
import { UPLOAD_DIR } from './controllers/upload.controller.js';

import authRoutes from './routes/auth.routes.js';
import storeRoutes from './routes/store.routes.js';
import flowerRoutes from './routes/flower.routes.js';
import cartRoutes from './routes/cart.routes.js';
import shippingAddressRoutes from './routes/shippingAddress.routes.js';
import orderRoutes from './routes/order.routes.js';
import meRoutes from './routes/me.routes.js';
import adminRoutes from './routes/admin.routes.js';

const app = express();

// Behind a hosting proxy, rate limits must see the visitor's IP, not the proxy's
app.set('trust proxy', trustProxySetting());
app.disable('x-powered-by');

// CORS — origins from CORS_ORIGINS (comma-separated; default http://localhost:WEB_PORT). In development any
// localhost port is also allowed so Vite can run on any free port.
const allowedOrigins = resolvePorts().corsOrigins;
const LOCALHOST = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(cors({
    origin: (origin, callback) => {
        // Requests without an Origin header (curl, server-to-server) carry no browser credentials
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        if (!isProduction && LOCALHOST.test(origin)) return callback(null, true);
        callback(new Error(`CORS policy: origin ${origin} not allowed`));
    },
    credentials: true,
}));

// The API only serves JSON and images, so its CSP forbids everything else.
// Cross-Origin-Resource-Policy stays strict (same-origin) for the API; only the
// /uploads route below relaxes it so the shop (another origin) can show photos.
// (The front end's own CSP is set on its static host — see DEPLOYMENT.md.)
app.use(helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: {
            defaultSrc: ["'none'"],
            imgSrc: ["'self'"],
            baseUri: ["'none'"],
            formAction: ["'none'"],
            frameAncestors: ["'none'"],
        },
    },
}));

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

if (process.env.NODE_ENV !== 'test') app.use(activityLogger);

// Uploaded product photos are embedded by the front end on its own origin
// (e.g. WEB_PORT → API_PORT locally, shop-domain → api.shop-domain in production)
app.use('/uploads', express.static(UPLOAD_DIR, {
    maxAge: '7d',
    index: false,
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
}));

// Health check for the hosting platform: 200 when the API and DB respond, 503 otherwise
app.get('/api/health', async (req, res) => {
    try {
        await Promise.race([
            sequelize.query('SELECT 1'),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000)),
        ]);
        res.json({ status: 'ok', db: 'ok' });
    } catch {
        res.status(503).json({ status: 'error', db: 'unreachable' });
    }
});

// Every state-changing API request needs the CSRF header (the session is a cookie)
app.use('/api', verifyCsrf);

app.use('/api/auth', authRoutes);
app.use('/api/store', storeRoutes);
app.use('/api/flowers', flowerRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/shipping-addresses', shippingAddressRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/me', meRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
