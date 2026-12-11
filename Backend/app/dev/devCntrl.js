import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';
import { getDevOutbox, clearDevOutbox } from '../utils/mailer.js';

const devCntrl = {};

const ROLES = ['admin', 'moderator', 'user'];
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Demo accounts created by "Create demo accounts", one per role.
export const DEMO_PASSWORD = 'Demo@1234';
const DEMO_USERS = [
    { name: 'Demo Admin', email: 'demo.admin@greenacre.test', phone: 9000000001, role: 'admin' },
    { name: 'Demo Moderator', email: 'demo.moderator@greenacre.test', phone: 9000000002, role: 'moderator' },
    { name: 'Demo User', email: 'demo.user@greenacre.test', phone: 9000000003, role: 'user' },
    { name: 'Demo Bidder', email: 'demo.bidder@greenacre.test', phone: 9000000004, role: 'user' }
];

// GET /api/dev/users?search=&role=&limit=
devCntrl.listUsers = async (req, res) => {
    const search = String(req.query.search || '').trim();
    const role = ROLES.includes(req.query.role) ? req.query.role : null;
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);

    const filter = {};
    if (role) filter.role = role;
    if (search) {
        const re = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ name: re }, { email: re }, { role: re }];
    }

    const [users, total, roleCounts] = await Promise.all([
        User.find(filter).select('name email role').sort({ createdAt: -1 }).limit(limit),
        User.countDocuments(filter),
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }])
    ]);
    const counts = Object.fromEntries(ROLES.map((r) => [r, 0]));
    roleCounts.forEach(({ _id, count }) => { if (_id in counts) counts[_id] = count; });

    res.json({ users, total, counts });
};

// POST /api/dev/login/:id: a normal login token for that user, no password.
devCntrl.loginAs = async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user });
};

// POST /api/dev/seed-demo: creates any missing demo account (never changes existing ones).
devCntrl.seedDemo = async (req, res) => {
    const password = await bcryptjs.hash(DEMO_PASSWORD, await bcryptjs.genSalt(10));
    const created = [];
    for (const demo of DEMO_USERS) {
        if (!(await User.exists({ email: demo.email }))) {
            await User.create({ ...demo, password });
            created.push(demo.email);
        }
    }
    res.status(created.length ? 201 : 200).json({ created, password: DEMO_PASSWORD });
};

// GET /api/dev/mails, DELETE /api/dev/mails
devCntrl.listMails = (req, res) => res.json(getDevOutbox());
devCntrl.clearMails = (req, res) => { clearDevOutbox(); res.json({ cleared: true }); };

export default devCntrl;
