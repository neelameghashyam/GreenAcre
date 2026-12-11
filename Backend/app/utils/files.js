import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');

// Deletes a stored upload given its public path (e.g. "/uploads/abc.jpg").
// Only touches files directly inside the uploads folder.
export const removeUpload = (publicPath) => {
    if (!publicPath || !publicPath.startsWith('/uploads/')) return;
    const fileName = path.basename(publicPath);
    fs.unlink(path.join(UPLOAD_DIR, fileName), (err) => {
        if (err && err.code !== 'ENOENT') console.error('Could not remove upload', fileName, err.message);
    });
};
