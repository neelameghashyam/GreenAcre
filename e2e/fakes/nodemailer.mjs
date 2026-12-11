import fs from 'fs';
const OUT = process.env.FAKE_MAIL_FILE;
export default {
  createTransport() {
    return {
      async sendMail(msg) {
        fs.appendFileSync(OUT, JSON.stringify({ to: msg.to, subject: msg.subject, text: msg.text || '', html: msg.html || '', attachments: (msg.attachments || []).map(a => ({ path: a.path, exists: fs.existsSync(a.path) })) }) + '\n');
        return { messageId: 'fake' };
      },
    };
  },
};
