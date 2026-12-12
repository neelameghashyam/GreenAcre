import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { articleValidationSchema } from '../validators/articlesValidators.js';
import { toPartialSchema } from '../validators/partial.js';
import articleCntrl from '../controllers/articlesCntrl.js';
import authenticateUser from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import uploadImages from '../middlewares/uploadImages.js';
import { asyncHandler as h } from '../utils/helpers.js';
import { MAX_ARTICLE_IMAGES } from '../utils/images.js';

const router = Router();
const id = validateObjectId();
const images = uploadImages(MAX_ARTICLE_IMAGES);
const staff = authorization(['admin', 'moderator']);

router.post('/create', authenticateUser, staff, images, checkSchema(articleValidationSchema), h(articleCntrl.create));
router.put('/edit/:id', authenticateUser, staff, id, images, checkSchema(toPartialSchema(articleValidationSchema)), h(articleCntrl.edit));
router.delete('/delete/:id', authenticateUser, staff, id, h(articleCntrl.delete));
router.get('/get-all', h(articleCntrl.getAll));
router.get('/get/:id', id, h(articleCntrl.getArticle));

export default router;
