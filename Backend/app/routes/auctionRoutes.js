import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { auctionValidationSchema } from '../validators/auctionValidators.js';
import { toPartialSchema } from '../validators/partial.js';
import auctionCntrl from '../controllers/auctionCntrl.js';
import authenticateUser, { optionalAuth } from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import upload from '../middlewares/multer.js';
import { asyncHandler as h } from '../utils/helpers.js';

const router = Router();
const id = validateObjectId();
const staff = authorization(['admin', 'moderator']);

router.post('/create', authenticateUser, upload.single('file'), checkSchema(auctionValidationSchema), h(auctionCntrl.create));
router.put('/edit/:id', authenticateUser, id, upload.single('file'), checkSchema(toPartialSchema(auctionValidationSchema)), h(auctionCntrl.edit));
router.delete('/delete/:id', authenticateUser, id, h(auctionCntrl.delete));
router.get('/all', optionalAuth, h(auctionCntrl.getAll));
router.get('/my-auctions', authenticateUser, h(auctionCntrl.getMyAuctions));
router.get('/get/:id', optionalAuth, id, h(auctionCntrl.get));
router.put('/approve/:id', authenticateUser, staff, id, h(auctionCntrl.approveAuctions));
router.put('/final-bid/:id', authenticateUser, staff, id, h(auctionCntrl.finalResults));

export default router;
