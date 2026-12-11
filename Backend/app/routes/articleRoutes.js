import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { articleValidationSchema } from '../validators/articlesValidators.js';
import { toPartialSchema } from '../validators/partial.js';
import articleCntrl from '../controllers/articlesCntrl.js';
import authenticateUser from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import upload from '../middlewares/multer.js';
import { asyncHandler as h } from '../utils/helpers.js';

const router = Router();
const id = validateObjectId();
const staff = authorization(['admin', 'moderator']);

router.post('/create', authenticateUser, staff, upload.single('file'), checkSchema(articleValidationSchema), h(articleCntrl.create));
router.put('/edit/:id', authenticateUser, staff, id, upload.single('file'), checkSchema(toPartialSchema(articleValidationSchema)), h(articleCntrl.edit));
router.delete('/delete/:id', authenticateUser, staff, id, h(articleCntrl.delete));
router.get('/get-all', h(articleCntrl.getAll));
router.get('/get/:id', id, h(articleCntrl.getArticle));

export default router;
