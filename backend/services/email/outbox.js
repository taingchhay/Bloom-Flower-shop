/**
 * Outbox worker: delivers queued emails with retries.
 *
 * - Polls every EMAIL_WORKER_INTERVAL_MS (default 15s); disable with EMAIL_WORKER_ENABLED=false.
 * - Claims due rows with FOR UPDATE SKIP LOCKED, so several API instances never
 *   send the same email twice (a row stays locked until its result is saved).
 * - After a failed attempt it retries after 1m, 5m, 30m, 2h, 6h; when attempt
 *   number MAX_ATTEMPTS (5) fails, the row is marked failed for an admin to retry.
 * - Delivery is at-least-once: if the process dies mid-send, the row is retried.
 */

import { Op } from 'sequelize';
import models from '../../models/index.js';
import { getEmailDriver } from './index.js';

export const MAX_ATTEMPTS = 5;
export const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000];

/** Delay before the next attempt, given how many attempts have been made. */
export const backoffAfter = (attempts) => BACKOFF_MS[Math.min(attempts, BACKOFF_MS.length) - 1];

/**
 * Deliver up to `limit` due emails. Returns counts for logging/tests.
 * @param {{ limit?: number, now?: Date, driver?: { send: Function } }} options
 */
export async function processOutbox({ limit = 10, now = new Date(), driver = getEmailDriver() } = {}) {
    const { sequelize, EmailOutbox } = models;
    const result = { sent: 0, retried: 0, failed: 0 };

    await sequelize.transaction(async (transaction) => {
        const rows = await EmailOutbox.findAll({
            where: { status: 'pending', nextAttemptAt: { [Op.lte]: now } },
            order: [['nextAttemptAt', 'ASC'], ['id', 'ASC']],
            limit,
            lock: transaction.LOCK.UPDATE,
            skipLocked: true,
            transaction,
        });

        for (const row of rows) {
            const attempts = row.attempts + 1;
            try {
                await driver.send({ to: row.to, subject: row.subject, html: row.html, text: row.text });
                await row.update({ status: 'sent', attempts, sentAt: new Date(), lastError: null }, { transaction });
                result.sent++;
            } catch (error) {
                const message = String(error.message || error).slice(0, 2000);
                if (attempts >= MAX_ATTEMPTS) {
                    await row.update({ status: 'failed', attempts, lastError: message }, { transaction });
                    result.failed++;
                    console.error(`[email] giving up on #${row.id} "${row.subject}" after ${attempts} attempts: ${message}`);
                } else {
                    await row.update({
                        attempts,
                        lastError: message,
                        nextAttemptAt: new Date(now.getTime() + backoffAfter(attempts)),
                    }, { transaction });
                    result.retried++;
                }
            }
        }
    });

    return result;
}

let timer = null;
let running = false;

/** Starts polling (no-op if disabled or already running). */
export function startEmailWorker({ intervalMs = Number(process.env.EMAIL_WORKER_INTERVAL_MS) || 15_000 } = {}) {
    if (process.env.EMAIL_WORKER_ENABLED === 'false' || timer) return false;
    const tick = async () => {
        if (running) return; // never overlap batches in one process
        running = true;
        try {
            let batch;
            do {
                batch = await processOutbox();
            } while (batch.sent + batch.retried + batch.failed >= 10); // drain a backlog quickly
        } catch (error) {
            console.error(`[email] worker error: ${error.message}`);
        } finally {
            running = false;
        }
    };
    timer = setInterval(tick, intervalMs);
    timer.unref?.();
    tick();
    return true;
}

export function stopEmailWorker() {
    if (timer) clearInterval(timer);
    timer = null;
}

/** Admin: put a failed email back in the queue for immediate delivery. */
export async function retryEmail(id) {
    const [count] = await models.EmailOutbox.update(
        { status: 'pending', attempts: 0, nextAttemptAt: new Date() },
        { where: { id, status: 'failed' } }
    );
    return count > 0;
}
