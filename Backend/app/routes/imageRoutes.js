import { Router } from 'express';
import imageCntrl from '../controllers/imageCntrl.js';
import { asyncHandler as h } from '../utils/helpers.js';

const router = Router();

router.get('/:id', h(imageCntrl.get));

export default router;
