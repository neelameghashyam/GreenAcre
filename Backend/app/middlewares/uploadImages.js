import multer from 'multer';
import { IMAGE_TYPES } from '../models/imageModel.js';
import { detectImageType } from '../utils/images.js';

const MAX_MB = 2;
const TYPE_ERROR = 'Only JPEG, PNG, WebP or GIF images are allowed';

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

const fileFilter = (req, file, cb) =>
    (IMAGE_TYPES.includes(file.mimetype) ? cb(null, true) : cb(badRequest(TYPE_ERROR)));

// Reads up to `max` images from the "images" form field into memory (req.files).
// Nothing is stored until the controller has checked the rest of the request.
const uploadImages = (max) => {
    const tooMany = `You can upload up to ${max} ${max === 1 ? 'image' : 'images'}`;
    const upload = multer({
        storage: multer.memoryStorage(),
        fileFilter,
        limits: { fileSize: MAX_MB * 1024 * 1024, files: max }
    }).array('images', max);

    return (req, res, next) => upload(req, res, (err) => {
        if (err?.code === 'LIMIT_FILE_SIZE') return next(badRequest(`Each image must be ${MAX_MB} MB or smaller`));
        if (err?.code === 'LIMIT_FILE_COUNT') return next(badRequest(tooMany));
        if (err?.code === 'LIMIT_UNEXPECTED_FILE') return next(badRequest(err.field === 'images' ? tooMany : 'Images must be sent in the "images" field'));
        if (err) return next(err);
        if (req.files?.some((file) => !detectImageType(file.buffer))) return next(badRequest(TYPE_ERROR));
        next();
    });
};

export default uploadImages;
