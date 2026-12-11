import fs from 'fs';
// Outcome of the next checkout is read from a control file: "paid" or "cancel".
const outcome = () => { try { return fs.readFileSync(process.env.FAKE_STRIPE_CONTROL, 'utf8').trim(); } catch { return 'paid'; } };
const sessions = new Map();
let n = 0;
export default class Stripe {
  constructor() {
    this.checkout = {
      sessions: {
        create: async (opts) => {
          const id = `cs_fake_${++n}`;
          const paid = outcome() === 'paid';
          sessions.set(id, { id, opts, paid });
          // Real Stripe shows a hosted page; the fake jumps straight to the return URL.
          return { id, url: paid ? opts.success_url : opts.cancel_url };
        },
        retrieve: async (id) => {
          const s = sessions.get(id);
          if (!s) throw new Error('No such checkout.session');
          return { id, payment_status: s.paid ? 'paid' : 'unpaid', status: s.paid ? 'complete' : 'open' };
        },
      },
    };
  }
}
