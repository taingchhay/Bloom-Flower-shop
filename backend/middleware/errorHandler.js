/**
 * Central 404 and error handlers. Mounted last in app.js.
 * Never leaks internal error messages or stacks to the client.
 */

import { isProduction } from '../config/env.js';

/** Error with an HTTP status that is safe to show to the client. */
export class HttpError extends Error {
    constructor(status, message, extra = {}) {
        super(message);
        this.status = status;
        this.extra = extra;
        this.expose = true;
    }
}

export const notFoundHandler = (req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (error, req, res, next) => {
    if (error.expose && error.status) {
        return res.status(error.status).json({ success: false, message: error.message, ...error.extra });
    }

    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, message: 'Malformed JSON body' });
    }

    if (error.name === 'MulterError') {
        const message = error.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2 MB or smaller' : 'Upload failed';
        return res.status(400).json({ success: false, message });
    }

    if (error.name === 'SequelizeValidationError') {
        const errors = {};
        error.errors.forEach((err) => { errors[err.path] = err.message; });
        return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }

    if (error.name === 'SequelizeUniqueConstraintError') {
        return res.status(409).json({ success: false, message: 'This record already exists' });
    }

    if (error.message?.startsWith('CORS policy')) {
        return res.status(403).json({ success: false, message: 'Origin not allowed' });
    }

    console.error(`[${req.method} ${req.originalUrl}]`, isProduction ? error.message : error);
    res.status(500).json({ success: false, message: 'Internal server error' });
};
