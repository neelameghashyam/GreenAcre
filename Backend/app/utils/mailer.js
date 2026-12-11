import nodemailer from 'nodemailer';
import { devModeEnabled } from './devMode.js';

let transporter;

// One lazily-created transporter shared by every controller that sends mail.
const getTransporter = () => {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            service: 'Gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_APP_PASS
            }
        });
    }
    return transporter;
};

// Dev mode: mail is kept in memory (newest first) and shown in the dev
// switcher's Email tab instead of being sent, so testing never emails real
// people and works without Gmail credentials.
const DEV_OUTBOX_LIMIT = 50;
const devOutbox = [];
let devMailId = 0;

export const getDevOutbox = () => devOutbox;
export const clearDevOutbox = () => { devOutbox.length = 0; };

export const sendMail = async (options) => {
    const mail = { from: process.env.EMAIL_USER, ...options };
    if (devModeEnabled()) {
        devOutbox.unshift({
            id: ++devMailId,
            to: mail.to,
            subject: mail.subject,
            text: mail.text,
            html: mail.html,
            attachments: (mail.attachments || []).map((a) => a.filename).filter(Boolean),
            sentAt: new Date().toISOString()
        });
        devOutbox.length = Math.min(devOutbox.length, DEV_OUTBOX_LIMIT);
        return { messageId: `dev-${devMailId}`, devOutbox: true };
    }
    return getTransporter().sendMail(mail);
};
