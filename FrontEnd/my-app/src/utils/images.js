// Same limits as the API's upload middleware.
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_LISTING_PHOTOS = 5;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
// Largest photo people can choose; it is shrunk in the browser before upload.
export const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;

// A listing's image paths, cover first. Older records have a single `file` instead.
export const imagesOf = (doc) => {
    if (doc?.images?.length) return doc.images;
    return doc?.file ? [doc.file] : [];
};

export const coverOf = (doc) => imagesOf(doc)[0] || '';

// Adds photos to a form: new ones as files, and the full order with the cover first.
// items: [{ path }] for stored photos, [{ file }] for new ones.
export const appendImages = (formData, items) => {
    let added = 0;
    const order = items.map(({ path, file }) => {
        if (!file) return path;
        formData.append('images', file, file.name);
        added += 1;
        return `new:${added - 1}`;
    });
    formData.append('imageOrder', JSON.stringify(order));
};
