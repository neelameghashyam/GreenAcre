import { Router } from 'express';
import { checkSchema } from 'express-validator';
import {
    userRegisterSchema, userLoginSchema, userResetPassSchema, userForgotPassword,
    userOtpVerificationSchema, userResetForgetPassSchema
} from '../validators/userValidators.js';
import userCntrl from '../controllers/userCntrl.js';
import authenticateUser from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import { asyncHandler as h } from '../utils/helpers.js';

const router = Router();

router.post('/register', checkSchema(userRegisterSchema), h(userCntrl.register));
router.post('/login', checkSchema(userLoginSchema), h(userCntrl.login));
router.put('/edit', authenticateUser, h(userCntrl.edit));
router.put('/reset', authenticateUser, checkSchema(userResetPassSchema), h(userCntrl.resetPass));
router.get('/accounts', authenticateUser, authorization(['admin', 'moderator']), h(userCntrl.account));
router.get('/account', authenticateUser, h(userCntrl.myAccount));
router.post('/forget-password', checkSchema(userForgotPassword), h(userCntrl.forgotPassword));
router.put('/otp-verification', checkSchema(userOtpVerificationSchema), h(userCntrl.otpVerification));
router.put('/reset-forget-password', checkSchema(userResetForgetPassSchema), h(userCntrl.resetForgotPassword));
router.get('/:id', authenticateUser, validateObjectId(), h(userCntrl.OwnerAccount));
router.put('/role/:id', authenticateUser, authorization(['admin']), validateObjectId(), h(userCntrl.changeRole));
router.delete('/deleteUser/:id', authenticateUser, authorization(['admin']), validateObjectId(), h(userCntrl.destroy));

export default router;
