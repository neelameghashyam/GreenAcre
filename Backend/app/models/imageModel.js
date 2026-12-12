import crypto from 'crypto';
import { Schema, model } from 'mongoose';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// Images live in their own collection; listings only keep the path to them.
const imageSchema = new Schema({
    // Random id: ObjectIds are partly predictable, so photos of listings that are
    // still waiting for approval could be guessed.
    _id: { type: String, default: () => crypto.randomBytes(16).toString('hex') },
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true, enum: IMAGE_TYPES },
    size: Number,
    user: Schema.Types.ObjectId
}, { timestamps: true });

const Image = model('Image', imageSchema);

export default Image;
