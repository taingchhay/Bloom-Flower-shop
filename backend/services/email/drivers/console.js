/** Development driver: prints the email (plain-text version) to the server log. */
export default {
    async send({ to, subject, text }) {
        if (process.env.NODE_ENV === 'test') return;
        console.log([
            '',
            '──────── email (EMAIL_DRIVER=console, not sent) ────────',
            `To:      ${to}`,
            `Subject: ${subject}`,
            '',
            text,
            '────────────────────────────────────────────────────────',
            '',
        ].join('\n'));
    },
};
