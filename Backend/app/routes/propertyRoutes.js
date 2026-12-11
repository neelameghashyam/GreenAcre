import { Router } from 'express';
import { checkSchema } from 'express-validator';
import { postValidationSchema } from '../validators/postValidators.js';
import { toPartialSchema } from '../validators/partial.js';
import postCntrl from '../controllers/postCntrl.js';
import authenticateUser, { optionalAuth } from '../middlewares/authentication.js';
import authorization from '../middlewares/authorization.js';
import validateObjectId from '../middlewares/validateObjectId.js';
import upload from '../middlewares/multer.js';
import { asyncHandler as h } from '../utils/helpers.js';

const router = Router();
const id = validateObjectId();

// Authentication runs before the upload, so anonymous requests can't write files.
router.post('/post-property', authenticateUser, upload.single('file'), checkSchema(postValidationSchema), h(postCntrl.create));
router.put('/edit/:id', authenticateUser, id, upload.single('file'), checkSchema(toPartialSchema(postValidationSchema)), h(postCntrl.edit));
router.delete('/post-delete/:id', authenticateUser, id, h(postCntrl.deletePost));
router.get('/posts', optionalAuth, h(postCntrl.allPosts));
router.get('/post/:id', optionalAuth, id, h(postCntrl.getPost));
router.put('/approve/:id', authenticateUser, authorization(['admin', 'moderator']), id, h(postCntrl.approvePosts));
router.put('/views/:id', id, h(postCntrl.views));
router.get('/my-properties', authenticateUser, h(postCntrl.allPostsOfUser));

export default router;
