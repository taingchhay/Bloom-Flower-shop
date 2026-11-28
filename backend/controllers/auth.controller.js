/**
 * Authentication Controller - registration, login, Google sign-in.
 *
 * Input shape is validated by zod in auth.routes.js; this controller
 * handles uniqueness, hashing and token issuing.
 */

import { Op } from 'sequelize';
import models from '../models/index.js';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { setSessionCookie, clearSessionCookie } from '../middleware/auth.js';
import { requestPasswordReset, resetPassword, RESET_TOKEN_MINUTES } from '../services/passwordReset.js';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/** What the browser may know about the signed-in user (the token stays in an httpOnly cookie). */
const publicUser = (user) => ({ id: user.id, email: user.email, username: user.username, role: user.role });

const saltRounds = () => parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;

/**
 * @route POST /api/auth/register
 * @body {username, email, password, phone}
 */
export const register = async (req, res, next) => {
    try {
        const { username, email, password, phone } = req.body;

        const existing = await models.User.findOne({
            where: { [Op.or]: [{ email }, { username }] },
            attributes: ['email', 'username'],
        });

        if (existing) {
            const field = existing.email === email ? 'email' : 'username';
            return res.status(400).json({
                success: false,
                message: field === 'email' ? 'User with this email already exists' : 'Username already taken',
                errors: { [field]: field === 'email' ? 'This email is already registered' : 'This username is taken' },
            });
        }

        const user = await models.User.create({
            email,
            password: await bcrypt.hash(password, saltRounds()),
            phone,
            username,
        });

        setSessionCookie(res, user);
        res.status(201).json({ success: true, message: 'User registered successfully', user: publicUser(user) });
    } catch (error) {
        next(error);
    }
};

/**
 * @route POST /api/auth/login
 * @body {email, password}
 */
export const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const user = await models.User.findOne({ where: { email } });

        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        // Google-only users have no password
        if (!user.password) {
            return res.status(400).json({
                success: false,
                message: 'This account uses Google Sign-In. Please click "Sign in with Google" instead.'
            });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        setSessionCookie(res, user);
        res.status(200).json({ success: true, message: 'Login successful', user: publicUser(user) });
    } catch (error) {
        next(error);
    }
};

/**
 * Verifies a Google ID token, finds or creates the user, and returns a JWT.
 *
 * @route POST /api/auth/google
 * @body {credential} Google ID token
 */
export const googleLogin = async (req, res) => {
    try {
        const { credential } = req.body;

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });

        const { sub: googleId, email, name, email_verified: emailVerified } = ticket.getPayload();

        if (!email || emailVerified === false) {
            return res.status(400).json({ success: false, message: 'Google account must have a verified email' });
        }

        let user = await models.User.findOne({ where: { googleId } });

        if (!user) {
            user = await models.User.findOne({ where: { email } });

            if (user) {
                // Link Google account to existing user
                user.googleId = googleId;
                await user.save();
            } else {
                // Safe username: lowercase, alphanumeric + underscore, max 40 chars
                const rawName = (name || email.split('@')[0])
                    .toLowerCase()
                    .replace(/[^a-z0-9_]/g, '_')
                    .replace(/_+/g, '_')
                    .replace(/^_|_$/g, '')
                    .slice(0, 40) || 'user';

                let uniqueUsername = rawName;
                let counter = 1;
                while (await models.User.findOne({ where: { username: uniqueUsername } })) {
                    uniqueUsername = `${rawName}${counter}`;
                    counter++;
                }

                user = await models.User.create({ email, username: uniqueUsername, googleId, password: null });
            }
        }

        setSessionCookie(res, user);
        res.status(200).json({ success: true, message: 'Google login successful', user: publicUser(user) });
    } catch (error) {
        console.error('Google login error:', error.message);
        res.status(401).json({ success: false, message: 'Google authentication failed' });
    }
};

/** @route GET /api/auth/me — who is signed in (401 if nobody) */
export const me = async (req, res) => {
    res.json({ success: true, user: req.user });
};

/**
 * @route POST /api/auth/change-password {currentPassword, newPassword}
 * Ends every other session (tokenVersion + 1) and gives this device a fresh cookie.
 */
export const changePassword = async (req, res, next) => {
    try {
        const user = await models.User.findByPk(req.user.id);
        if (!user.password) {
            return res.status(400).json({
                success: false,
                message: 'Your account uses Google Sign-In, so it has no password. Use "Forgot password?" to create one.',
            });
        }
        if (!(await bcrypt.compare(req.body.currentPassword, user.password))) {
            return res.status(400).json({
                success: false,
                message: 'Your current password is not correct',
                errors: { currentPassword: 'Your current password is not correct' },
            });
        }
        if (await bcrypt.compare(req.body.newPassword, user.password)) {
            return res.status(400).json({
                success: false,
                message: 'Choose a password different from your current one',
                errors: { newPassword: 'Choose a password different from your current one' },
            });
        }

        user.password = await bcrypt.hash(req.body.newPassword, saltRounds());
        user.tokenVersion += 1;
        await user.save();

        setSessionCookie(res, user); // this device stays signed in
        res.json({ success: true, message: 'Password changed. Other devices have been logged out.' });
    } catch (error) {
        next(error);
    }
};

/** @route POST /api/auth/logout-all — ends every session, including this one */
export const logoutAll = async (req, res, next) => {
    try {
        await models.User.increment('tokenVersion', { where: { id: req.user.id } });
        clearSessionCookie(res);
        res.json({ success: true, message: 'Logged out of all devices' });
    } catch (error) {
        next(error);
    }
};

/** @route POST /api/auth/logout — clears the session cookie (works even if it already expired) */
export const logout = (req, res) => {
    clearSessionCookie(res);
    res.json({ success: true, message: 'Logged out' });
};

/**
 * @route POST /api/auth/forgot-password {email}
 * Same response whether or not the account exists.
 */
export const forgotPassword = async (req, res, next) => {
    try {
        await requestPasswordReset(req.body.email);
        res.json({
            success: true,
            message: `If an account exists for that email, we’ve sent a link to reset the password. The link expires in ${RESET_TOKEN_MINUTES} minutes.`,
        });
    } catch (error) {
        next(error);
    }
};

/** @route POST /api/auth/reset-password {token, password} */
export const resetPasswordHandler = async (req, res, next) => {
    try {
        await resetPassword(req.body.token, req.body.password);
        res.json({ success: true, message: 'Your password has been changed. You can now log in.' });
    } catch (error) {
        next(error);
    }
};
