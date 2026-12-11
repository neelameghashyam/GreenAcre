import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { bidderValidationSchema } from '../validators/biddersValidators.js';
import bidderCntrl from '../controllers/biddersCntrl.js';
import authenticateUser from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import { asyncHandler as h } from '../utils/helpers.js';

const router = Router();
const id = validateObjectId();

router.post('/create', authenticateUser, checkSchema(bidderValidationSchema), h(bidderCntrl.create));
router.put('/edit/:id', authenticateUser, id, checkSchema(bidderValidationSchema), h(bidderCntrl.edit));
router.delete('/delete/:id', authenticateUser, authorization(['admin', 'moderator']), id, h(bidderCntrl.delete));
router.get('/get-all-of-auction/:id', authenticateUser, id, h(bidderCntrl.getAllOfAuction));
router.get('/get/:id', authenticateUser, id, h(bidderCntrl.getOne));
router.get('/:id', authenticateUser, id, h(bidderCntrl.bidded));

export default router;
