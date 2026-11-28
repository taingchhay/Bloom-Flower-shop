/**
 * Email service.
 *
 * sendEmail({ to, subject, html, text }, { transaction }) only QUEUES the email
 * in the email_outbox table. Pass the transaction of the change that triggers
 * the email (an order, a cancellation…) so the email is queued exactly when
 * that change is saved — and not at all if it rolls back.
 *
 * The outbox worker (./outbox.js) delivers queued emails with retries through
 * the driver chosen by EMAIL_DRIVER:
 *   console (default) — prints the email to the server log, no network calls
 *   smtp              — nodemailer (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM)
 */

import '../../config/env.js';
import models from '../../models/index.js';
import consoleDriver from './drivers/console.js';
import smtpDriver from './drivers/smtp.js';

const drivers = { console: consoleDriver, smtp: smtpDriver };

/** Driver name in use (falls back to console for unknown values). */
export const emailDriverName = () => (drivers[process.env.EMAIL_DRIVER] ? process.env.EMAIL_DRIVER : 'console');

/** The configured delivery driver ({ send(message) }), used by the outbox worker. */
export const getEmailDriver = () => drivers[emailDriverName()];

export async function sendEmail({ to, subject, html, text }, { transaction } = {}) {
    if (!to) return { queued: false, reason: 'no recipient' };
    const row = { to, subject, html, text, status: 'pending', nextAttemptAt: new Date() };

    if (transaction) {
        // Inside a transaction an error must roll back the whole change, so let it throw
        await models.EmailOutbox.create(row, { transaction });
        return { queued: true };
    }
    try {
        await models.EmailOutbox.create(row);
        return { queued: true };
    } catch (error) {
        console.error(`[email] could not queue "${subject}": ${error.message}`);
        return { queued: false, reason: error.message };
    }
}

/**
 * Run a job in the background (after the response is sent). Used where the
 * response must not depend on whether an email is queued (password reset).
 */
export function sendInBackground(job) {
    Promise.resolve()
        .then(job)
        .catch((error) => console.error(`[email] background job failed: ${error.message}`));
}
