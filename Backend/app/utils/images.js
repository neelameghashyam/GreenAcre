import Image from '../models/imageModel.js';

const PREFIX = '/api/image/';
export const IMAGE_ID = /^[0-9a-f]{32}$/;

export const imagePath = (id) => `${PREFIX}${id}`;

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
