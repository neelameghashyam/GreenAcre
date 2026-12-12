import { IMAGE_TYPES, MAX_ORIGINAL_BYTES, MAX_UPLOAD_BYTES } from './images';

const MAX_SIDE = 1600;
const TARGET_BYTES = 200 * 1024;

const loadImage = (file) =>
    new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('This image could not be read'));
        };
        img.src = url;
    });

const toJpeg = (canvas, quality) =>
    new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('This image could not be read'))), 'image/jpeg', quality);
    });

// Prepares a chosen photo for upload: at most 1600px on its longest side and about 200 KB.
// Throws an Error with a message for the user when the file can't be used.
export default async function shrinkImage(file) {
    if (!IMAGE_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG, WebP or GIF image');
    if (file.size > MAX_ORIGINAL_BYTES) throw new Error('The image must be 15 MB or smaller');

    const img = await loadImage(file);
    // Redrawing a GIF would drop its animation, so it is sent as it is.
    if (file.type === 'image/gif') {
        if (file.size > MAX_UPLOAD_BYTES) throw new Error('A GIF must be 2 MB or smaller');
        return file;
    }

    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    // JPEGs are always redrawn: that removes the GPS position phones store in photos.
    const isJpeg = file.type === 'image/jpeg';
    if (!isJpeg && scale === 1 && file.size <= TARGET_BYTES) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let blob;
    for (const quality of [0.8, 0.7, 0.6, 0.5]) {
        blob = await toJpeg(canvas, quality);
        if (blob.size <= TARGET_BYTES) break;
    }
    if (!isJpeg && blob.size >= file.size && file.size <= MAX_UPLOAD_BYTES) return file;
    if (blob.size > MAX_UPLOAD_BYTES) throw new Error('The image is too large, even after shrinking it');
    return new File([blob], `${file.name.replace(/\.[^.]*$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' });
}
