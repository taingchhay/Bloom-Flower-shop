/**
 * Authentication Routes
 *
 * - POST /register  (rate limited)
 * - POST /login     (rate limited)
 * - POST /google    (rate limited)
 * - POST /forgot-password  (rate limited) always the same answer
 * - POST /reset-password   (rate limited) single-use token from the email
 * - GET  /csrf      issue the CSRF token (cookie + body)
 * - POST /logout    clear the session cookie
 * - POST /logout-all       end every session (all devices)
 * - POST /change-password  (rate limited) current + new password; other devices logged out
 * - GET  /me        current user
 */

import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { register, login, googleLogin, me, logout, logoutAll, changePassword, forgotPassword, resetPasswordHandler } from '../controllers/auth.controller.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT) || 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
});

// Separate counter so reset attempts can't be spread across the login budget
const resetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT) || 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
});

const email = z.string().trim().toLowerCase().pipe(z.email('Please provide a valid email address').max(255));

const registerSchema = z.object({
    username: z.string().trim().min(3, 'Username must be at least 3 characters').max(50)
        .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, dots, dashes and underscores'),
    email,
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    phone: z.string().trim().min(6, 'Please enter a valid phone number').max(20)
        .regex(/^[+\d][\d\s-]*$/, 'Please enter a valid phone number'),
});

const loginSchema = z.object({
    email,
    password: z.string().min(1, 'Password is required').max(128),
});

const googleSchema = z.object({ credential: z.string().min(1).max(4096) });

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/google', authLimiter, validate({ body: googleSchema }), googleLogin);
router.post('/forgot-password', resetLimiter, validate({ body: z.object({ email }) }), forgotPassword);
router.post('/reset-password', resetLimiter, validate({
    body: z.object({
        token: z.string().min(20, 'This reset link is invalid').max(200, 'This reset link is invalid'),
        password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    }),
}), resetPasswordHandler);

router.get('/csrf', issueCsrfToken);
router.post('/logout', logout);
router.post('/logout-all', authenticateToken, logoutAll);
router.post('/change-password', resetLimiter, authenticateToken, validate({
    body: z.object({
        currentPassword: z.string().min(1, 'Enter your current password').max(128),
        newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    }),
}), changePassword);

router.get('/me', authenticateToken, me);

export default router;
