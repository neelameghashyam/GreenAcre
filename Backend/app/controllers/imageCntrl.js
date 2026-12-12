import Image from '../models/imageModel.js';
import { IMAGE_ID } from '../utils/images.js';

const imageCntrl = {};

// Serve a stored image
imageCntrl.get = async (req, res) => {
    const image = IMAGE_ID.test(req.params.id) ? await Image.findById(req.params.id) : null;
    if (!image) {
        return res.status(404).json({ error: 'Image not found' });
    }
    res.set({
        'Content-Type': image.contentType,
        // An image never changes (a new photo gets a new id), so it can be cached for good.
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff'
    });
    res.send(image.data);
};

export default imageCntrl;
