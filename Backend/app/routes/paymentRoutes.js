import { Router } from 'express';
import paymentCntrl from '../controllers/paymentCntrl.js';
import authenticateUser from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import { asyncHandler as h } from '../utils/helpers.js';

const router = Router();
const id = validateObjectId();

router.post('/create', authenticateUser, h(paymentCntrl.create));
router.put('/verify/:id', authenticateUser, h(paymentCntrl.verify));
router.get('/my-status', authenticateUser, h(paymentCntrl.myStatus));
router.delete('/delete/:id', authenticateUser, id, h(paymentCntrl.delete));
router.get('/get-all', authenticateUser, authorization(['admin']), h(paymentCntrl.getAll));
router.get('/get/:id', authenticateUser, id, h(paymentCntrl.getOne));

export default router;
