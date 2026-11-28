/** SMTP driver (any provider: Gmail/Workspace, Mailgun, SendGrid, Amazon SES, Brevo, …). */

import nodemailer from 'nodemailer';

let transporter;

function getTransporter() {
    if (!transporter) {
        const missing = ['SMTP_HOST', 'EMAIL_FROM'].filter((k) => !process.env[k]);
        if (missing.length) throw new Error(`SMTP is not configured (missing ${missing.join(', ')})`);
        const port = Number(process.env.SMTP_PORT) || 587;
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure: port === 465, // 465 = implicit TLS; 587 upgrades with STARTTLS
            auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
            connectionTimeout: 10000,
        });
    }
    return transporter;
}

export default {
    async send({ to, subject, html, text }) {
        await getTransporter().sendMail({ from: process.env.EMAIL_FROM, to, subject, html, text });
    },
};
