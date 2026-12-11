import express from 'express';
import devCntrl from './devCntrl.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import { asyncHandler } from '../utils/helpers.js';

const router = express.Router();

// Second lock: even with dev mode on, only requests from this machine are served,
// so other devices on the network can't log in as anyone.
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
router.use((req, res, next) => {
    if (!LOOPBACK.has(req.socket.remoteAddress)) {
        return res.status(403).json({ error: 'Dev tools only answer requests from localhost' });
    }
    next();
});

router.get('/users', asyncHandler(devCntrl.listUsers));
router.post('/login/:id', validateObjectId(), asyncHandler(devCntrl.loginAs));
router.post('/seed-demo', asyncHandler(devCntrl.seedDemo));
router.get('/mails', devCntrl.listMails);
router.delete('/mails', devCntrl.clearMails);

export default router;
