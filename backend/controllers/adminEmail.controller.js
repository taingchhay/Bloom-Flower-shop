import { Op } from 'sequelize';
import models from '../models/index.js';
import { retryEmail } from '../services/email/outbox.js';

/**
 * @route GET /api/admin/emails
 * Delivery overview: counts by status (sent in the last 24h) and the most
 * recent failed emails. Message bodies are not returned.
 */
export const getEmailDelivery = async (req, res, next) => {
    try {
        const { EmailOutbox } = models;
        const since = new Date(Date.now() - 24 * 3600 * 1000);
        const [pending, failedCount, sentLastDay, failed] = await Promise.all([
            EmailOutbox.count({ where: { status: 'pending' } }),
            EmailOutbox.count({ where: { status: 'failed' } }),
            EmailOutbox.count({ where: { status: 'sent', sentAt: { [Op.gte]: since } } }),
            EmailOutbox.findAll({
                where: { status: 'failed' },
                attributes: ['id', 'to', 'subject', 'attempts', 'lastError', 'createdAt', 'nextAttemptAt'],
                order: [['createdAt', 'DESC']],
                limit: 50,
            }),
        ]);
        res.json({ success: true, data: { pending, failed: failedCount, sentLastDay, failedEmails: failed } });
    } catch (error) {
        next(error);
    }
};

/** @route POST /api/admin/emails/:id/retry — re-queue a failed email for immediate delivery */
export const retryFailedEmail = async (req, res, next) => {
    try {
        const ok = await retryEmail(req.params.id);
        if (!ok) return res.status(404).json({ success: false, message: 'No failed email with that id' });
        res.json({ success: true, message: 'Email queued for another attempt' });
    } catch (error) {
        next(error);
    }
};
