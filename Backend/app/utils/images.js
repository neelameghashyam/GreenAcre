import Image from '../models/imageModel.js';
import { removeUpload } from './files.js';

export const MAX_LISTING_IMAGES = 5; // properties and auctions
export const MAX_ARTICLE_IMAGES = 1;

const PREFIX = '/api/image/';
export const IMAGE_ID = /^[0-9a-f]{32}$/;

export const imagePath = (id) => `${PREFIX}${id}`;

export const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

// The id inside one of our own image paths, or null for anything else.
export const imageIdOf = (path) => {
    if (typeof path !== 'string' || !path.startsWith(PREFIX)) return null;
    const id = path.slice(PREFIX.length);
    return IMAGE_ID.test(id) ? id : null;
};

// Works out the image type from the file's own bytes (the type sent by the
// browser can be anything). Returns null when it is not a supported image.
export const detectImageType = (buf) => {
    if (!buf || buf.length < 12) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (/^GIF8[79]a$/.test(buf.toString('latin1', 0, 6))) return 'image/gif';
    if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
    return null;
};

// Deletes stored images given their paths. Never throws: a leftover image must
// not fail a request whose listing was already saved or deleted.
export const removeImages = async (paths = []) => {
    paths.forEach(removeUpload); // old images on disk; ignores every other path
    const ids = paths.map(imageIdOf).filter(Boolean);
    if (!ids.length) return;
    try {
        await Image.deleteMany({ _id: { $in: ids } });
    } catch (err) {
        console.error('Could not remove images', ids.join(', '), err.message);
    }
};

// Stores uploaded files and returns their paths in the same order.
export const saveImages = async (files, userId) => {
    const saved = [];
    try {
        for (const file of files) {
            const image = await Image.create({
                data: file.buffer,
                contentType: detectImageType(file.buffer),
                size: file.buffer.length,
                user: userId
            });
            saved.push(imagePath(image._id));
        }
    } catch (err) {
        await removeImages(saved);
        throw err;
    }
    return saved;
};

// A record's image paths, including the single image of a record not migrated yet.
export const currentImages = (doc) => (doc.images.length ? [...doc.images] : [doc.file].filter(Boolean));

// Works out the final image list as entries: existing paths and "new:<n>" (the
// nth uploaded file). Returns null when the request doesn't change the images.
const planImages = (current, files, imageOrder, max) => {
    if (imageOrder === undefined) return files.length ? files.map((_, i) => `new:${i}`) : null;

    let order;
    try {
        order = JSON.parse(imageOrder);
    } catch {
        // handled by the check below
    }
    if (!Array.isArray(order) || order.some((entry) => typeof entry !== 'string')) {
        throw badRequest('imageOrder must be a JSON list of images');
    }
    if (order.length > max) throw badRequest(`You can have up to ${max} ${max === 1 ? 'image' : 'images'}`);
    if (new Set(order).size !== order.length) throw badRequest('imageOrder lists an image twice');

    // Only this record's own images: otherwise someone could attach another
    // listing's photo and then delete it.
    const uploaded = files.map((_, i) => `new:${i}`);
    if (order.some((entry) => !current.includes(entry) && !uploaded.includes(entry))) {
        throw badRequest('imageOrder contains an unknown image');
    }
    if (uploaded.some((entry) => !order.includes(entry))) throw badRequest('imageOrder must include every uploaded image');
    return order;
};

// Saves the record together with its image changes (req.files, req.body.imageOrder).
// New images are stored first and removed ones deleted last, so a failure part-way
// can leave an unused image but never a listing that points at a missing one.
export const saveWithImages = async (doc, req, max) => {
    const files = req.files || [];
    const current = currentImages(doc);
    const order = planImages(current, files, req.body.imageOrder, max);
    if (!order) return doc.save();

    const saved = await saveImages(files, req.userId);
    doc.images = order.map((entry) => (entry.startsWith('new:') ? saved[Number(entry.slice(4))] : entry));
    doc.file = undefined;
    try {
        await doc.save();
    } catch (err) {
        await removeImages(saved);
        throw err;
    }
    await removeImages(current.filter((path) => !doc.images.includes(path)));
    return doc;
};
