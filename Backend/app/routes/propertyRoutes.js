import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { postValidationSchema } from '../validators/postValidators.js';
import { toPartialSchema } from '../validators/partial.js';
import postCntrl from '../controllers/postCntrl.js';
import authenticateUser, { optionalAuth } from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import uploadImages from '../middlewares/uploadImages.js';
import { asyncHandler as h } from '../utils/helpers.js';
import { MAX_LISTING_IMAGES } from '../utils/images.js';

const router = Router();
const id = validateObjectId();
const images = uploadImages(MAX_LISTING_IMAGES);

// Authentication runs before the upload, so anonymous requests can't send files.
router.post('/post-property', authenticateUser, images, checkSchema(postValidationSchema), h(postCntrl.create));
router.put('/edit/:id', authenticateUser, id, images, checkSchema(toPartialSchema(postValidationSchema)), h(postCntrl.edit));
router.delete('/post-delete/:id', authenticateUser, id, h(postCntrl.deletePost));
router.get('/posts', optionalAuth, h(postCntrl.allPosts));
router.get('/post/:id', optionalAuth, id, h(postCntrl.getPost));
router.put('/approve/:id', authenticateUser, authorization(['admin', 'moderator']), id, h(postCntrl.approvePosts));
router.put('/views/:id', id, h(postCntrl.views));
router.get('/my-properties', authenticateUser, h(postCntrl.allPostsOfUser));

export default router;
