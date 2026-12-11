import nodemailer from 'nodemailer';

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

export const sendMail = (options) => getTransporter().sendMail({ from: process.env.EMAIL_USER, ...options });
