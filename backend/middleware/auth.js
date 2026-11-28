/**
 * Authentication Middleware
 *
 * - authenticateToken: verifies the JWT from the httpOnly session cookie and attaches req.user.
 *   Missing, invalid or expired tokens → 401 so the front end can log out.
 * - requireAdmin: 403 unless req.user.role === 'admin'.
 */

import jwt from 'jsonwebtoken';
import models from '../models/index.js';
import { SESSION_COOKIE, sessionCookieOptions, clearOptions } from '../config/cookies.js';

const { User } = models;

export const signUserToken = (user) => jwt.sign(
    { userId: user.id, email: user.email, role: user.role, tv: user.tokenVersion ?? 0 },
    process.env.JWT_USER_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
);

/** Puts a fresh session JWT for the user in the httpOnly cookie. */
export const setSessionCookie = (res, user) => {
    res.cookie(SESSION_COOKIE, signUserToken(user), sessionCookieOptions());
};

export const clearSessionCookie = (res) => {
    res.clearCookie(SESSION_COOKIE, clearOptions(sessionCookieOptions()));
};

export const authenticateToken = async (req, res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];

    if (!token) {
        return res.status(401).json({ message: 'Access token required', error: 'MISSING_TOKEN' });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_USER_SECRET);
    } catch (error) {
        const expired = error.name === 'TokenExpiredError';
        clearSessionCookie(res);
        return res.status(401).json({
            message: expired ? 'Token expired' : 'Invalid token',
            error: expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'
        });
    }

    try {
        // Make sure the user still exists and use the current role from the DB
        const user = await User.findByPk(decoded.userId, {
            attributes: ['id', 'email', 'username', 'role', 'tokenVersion', 'password']
        });

        if (!user) {
            clearSessionCookie(res);
            return res.status(401).json({ message: 'User not found', error: 'USER_NOT_FOUND' });
        }

        // Session ended by a password change/reset, role change or "log out of all devices"
        if ((decoded.tv ?? 0) !== user.tokenVersion) {
            clearSessionCookie(res);
            return res.status(401).json({ message: 'Your session has ended. Please log in again.', error: 'SESSION_REVOKED' });
        }

        req.user = {
            id: user.id,
            email: user.email,
            username: user.username,
            role: user.role,
            hasPassword: Boolean(user.password), // never the hash itself
        };
        next();
    } catch (error) {
        next(error);
    }
};

export const requireAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Authentication required', error: 'NOT_AUTHENTICATED' });
    }

    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required', error: 'INSUFFICIENT_PERMISSIONS' });
    }

    next();
};
