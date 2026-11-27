/**
 * Password reset with single-use, hashed, expiring tokens.
 *
 * - The raw token only ever exists in the emailed link; the DB stores its SHA-256.
 * - Tokens expire after 30 minutes and are marked used on success; any other
 *   open tokens for that user are invalidated at the same time.
 * - requestPasswordReset never reveals whether an account exists.
 * - A successful reset increments users.tokenVersion, ending every existing session.
 */

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import models from '../models/index.js';
import store from '../config/store.js';
import { sendEmail, sendInBackground } from './email/index.js';
import { passwordResetEmail, googleAccountResetEmail } from './email/templates.js';
import { HttpError } from '../middleware/errorHandler.js';

export const RESET_TOKEN_MINUTES = 30;

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Creates a token for the user and returns the raw value (for the email link). */
export async function createResetToken(userId, { now = new Date() } = {}) {
    const token = crypto.randomBytes(32).toString('base64url');
    await models.PasswordResetToken.create({
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + RESET_TOKEN_MINUTES * 60 * 1000),
    });
    return token;
}

/**
 * Handles "forgot password". Always resolves the same way; the email is
 * sent in the background so response time doesn't reveal anything either.
 */
export async function requestPasswordReset(email) {
    const user = await models.User.findOne({ where: { email }, attributes: ['id', 'email', 'username', 'password'] });
    if (!user) return;

    sendInBackground(async () => {
        const message = user.password
            ? passwordResetEmail({
                username: user.username,
                link: `${store.frontendUrl}/reset-password?token=${await createResetToken(user.id)}`,
                minutes: RESET_TOKEN_MINUTES,
            })
            : googleAccountResetEmail({ username: user.username, loginLink: `${store.frontendUrl}/login` });
        await sendEmail({ to: user.email, subject: message.subject, html: message.html, text: message.text });
    });
}

/** Sets a new password if the token is valid, unused and not expired. */
export async function resetPassword(token, password) {
    const row = await models.PasswordResetToken.findOne({ where: { tokenHash: hashToken(token) } });

    if (!row || row.usedAt) {
        throw new HttpError(400, 'This reset link is invalid or has already been used. Please request a new one.', { code: 'TOKEN_INVALID' });
    }
    if (row.expiresAt.getTime() < Date.now()) {
        throw new HttpError(400, 'This reset link has expired. Please request a new one.', { code: 'TOKEN_EXPIRED' });
    }

    const hashed = await bcrypt.hash(password, parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12);

    await models.sequelize.transaction(async (transaction) => {
        // Re-check inside the transaction so two simultaneous uses can't both succeed
        const [claimed] = await models.PasswordResetToken.update(
            { usedAt: new Date() },
            { where: { id: row.id, usedAt: null }, transaction }
        );
        if (claimed === 0) {
            throw new HttpError(400, 'This reset link is invalid or has already been used. Please request a new one.', { code: 'TOKEN_INVALID' });
        }
        // New password + new session version: every device has to sign in again
        await models.User.update(
            { password: hashed, tokenVersion: models.sequelize.literal('"tokenVersion" + 1') },
            { where: { id: row.userId }, transaction }
        );
        await models.PasswordResetToken.update(
            { usedAt: new Date() },
            { where: { userId: row.userId, usedAt: null, id: { [Op.ne]: row.id } }, transaction }
        );
    });
}
