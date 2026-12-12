// Moves old listing and article images into the images collection and links them
// from each record's `images` list.
//
//   node scripts/migrate-images.js                  report only, changes nothing
//   node scripts/migrate-images.js --apply          make the changes
//   ... --fill-samples                              use the app's own photos for missing sample images (seed-*.jpeg)
//   ... --clean-orphans                             instead: find images no record uses (add --apply to delete them)
//
// Safe to run again: records that were already moved are skipped. The old `file`
// value and the files in uploads/ are left alone, so the change can be undone.
import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import Post from '../app/models/postModel.js';
import Auction from '../app/models/auctionModel.js';
import Article from '../app/models/articlesModel.js';
import Image from '../app/models/imageModel.js';
import { detectImageType, imageIdOf, imagePath } from '../app/utils/images.js';
import { UPLOAD_DIR } from '../app/utils/files.js';

const OPTIONS = ['--apply', '--fill-samples', '--clean-orphans'];
const args = process.argv.slice(2);
const unknown = args.filter((a) => !OPTIONS.includes(a));
if (unknown.length) {
    console.error(`Unknown option: ${unknown.join(', ')}. Use ${OPTIONS.join(', ')}`);
    process.exit(1);
}
const apply = args.includes('--apply');
const fillSamples = args.includes('--fill-samples');
const cleanOrphans = args.includes('--clean-orphans');

const MB = 1024 * 1024;
const WARN_BYTES = 2 * MB;
const MAX_BYTES = 15 * MB; // MongoDB allows 16 MB per document
const DAY = 24 * 60 * 60 * 1000;

const PHOTO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../FrontEnd/my-app/src/bgImgs');
const SAMPLES = {
    'seed-land.jpeg': 'circleLand.jpeg',
    'seed-growth.jpeg': 'growthAg.jpeg',
    'seed-isolated.jpeg': 'Isolatedfarm.jpeg',
    'seed-poultry.jpeg': 'poultry farm.jpeg',
    'seed-cheap.jpeg': 'Cheap Land.jpeg',
    'seed-rebg.jpeg': 'rebg.jpeg',
    'seed-advagri.jpeg': 'Adv Agri.jpeg',
    'seed-dividend.jpeg': 'Dividend.jpeg'
};

const MODELS = [['property', Post], ['auction', Auction], ['article', Article]];

const readIfExists = async (file) => {
    try {
        return await fs.readFile(file);
    } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
    }
};

// Finds the bytes behind an old image value: { data, how } or { missing }.
const readOld = async (value) => {
    const base64 = /^data:image\/[\w.+-]+;base64,([\s\S]+)$/.exec(value);
    if (base64) return { data: Buffer.from(base64[1], 'base64'), how: 'moved' };
    if (!value.startsWith('/uploads/')) return { missing: 'unknown kind of image value' };

    const name = path.basename(value);
    let data = await readIfExists(path.join(UPLOAD_DIR, name));
    if (!data && /%[0-9a-f]{2}/i.test(name)) {
        try {
            data = await readIfExists(path.join(UPLOAD_DIR, path.basename(decodeURIComponent(name))));
        } catch (err) {
            if (!(err instanceof URIError)) throw err;
        }
    }
    if (data) return { data, how: 'moved' };
    if (fillSamples && SAMPLES[name]) {
        data = await readIfExists(path.join(PHOTO_DIR, SAMPLES[name]));
        if (data) return { data, how: 'filled' };
    }
    return { missing: `file not found: ${name}` };
};

const shorten = (value) => (value.length > 70 ? `${value.slice(0, 40)}… (${value.length} characters)` : value);

const migrate = async () => {
    const counts = { moved: 0, filled: 0, skipped: 0, missing: 0, failed: 0 };
    const problems = [];

    for (const [kind, Model] of MODELS) {
        for (const doc of await Model.find()) {
            // An edit made before this script ran can leave an old value inside `images`.
            const old = doc.images.length ? doc.images.filter((v) => !imageIdOf(v)) : [doc.file].filter(Boolean);
            if (!old.length) {
                counts.skipped += 1;
                continue;
            }
            const label = `${kind} ${doc._id}`;
            const created = [];
            try {
                const replacements = new Map();
                const found = [];
                for (const value of old) {
                    const { data, how, missing } = await readOld(value);
                    if (missing) {
                        counts.missing += 1;
                        problems.push(`missing  ${label}: ${missing === 'unknown kind of image value' ? `${missing}: ${shorten(value)}` : missing}`);
                        continue;
                    }
                    const contentType = detectImageType(data);
                    if (!contentType) throw new Error('not a JPEG, PNG, WebP or GIF image');
                    if (data.length > MAX_BYTES) throw new Error(`image is too large (${(data.length / MB).toFixed(1)} MB)`);
                    if (data.length > WARN_BYTES) problems.push(`large    ${label}: ${(data.length / MB).toFixed(1)} MB image, will load slowly`);
                    if (apply) {
                        const image = await Image.create({ data, contentType, size: data.length, user: doc.user });
                        created.push(image._id);
                        replacements.set(value, imagePath(image._id));
                    }
                    found.push(how);
                }
                if (apply && replacements.size) {
                    const images = (doc.images.length ? doc.images : old).map((v) => replacements.get(v) || v);
                    // Only if nobody changed the photos meanwhile (old records have no `images` at all).
                    const unchanged = doc.images.length ? { images: { $eq: [...doc.images] } } : { 'images.0': { $exists: false } };
                    // timestamps: false keeps the record's updatedAt.
                    const result = await Model.updateOne(
                        { _id: doc._id, ...unchanged },
                        { $set: { images: images.filter((v) => imageIdOf(v) || doc.images.includes(v)) } },
                        { timestamps: false }
                    );
                    if (!result.modifiedCount) throw new Error('record was changed while the script ran; run it again');
                }
                found.forEach((how) => { counts[how] += 1; });
            } catch (err) {
                if (created.length) await Image.deleteMany({ _id: { $in: created } });
                counts.failed += 1;
                problems.push(`failed   ${label}: ${err.message}`);
            }
        }
    }

    if (problems.length) console.log(`${problems.join('\n')}\n`);
    console.log(`${apply ? 'Done' : 'Report only, nothing was changed'}: ${counts.moved} moved, ${counts.filled} filled with sample photos, ` +
        `${counts.missing} missing, ${counts.failed} failed, ${counts.skipped} records with nothing to do`);
    if (!apply && counts.moved + counts.filled) console.log('Run again with --apply to make these changes.');
    return counts.failed ? 1 : 0;
};

// Images no record uses, e.g. after a crash half-way through saving a listing.
// Recent ones are left alone: their listing may be being saved right now.
const orphans = async () => {
    const used = new Set();
    for (const [, Model] of MODELS) {
        for (const { images } of await Model.find({}, 'images').lean()) (images || []).forEach((p) => used.add(imageIdOf(p)));
    }
    const old = await Image.find({ createdAt: { $lt: new Date(Date.now() - DAY) } }, '_id size').lean();
    const unused = old.filter((image) => !used.has(image._id));
    const size = unused.reduce((sum, image) => sum + (image.size || 0), 0) / MB;
    if (apply && unused.length) await Image.deleteMany({ _id: { $in: unused.map((image) => image._id) } });
    console.log(`${unused.length} unused images (${size.toFixed(1)} MB)${apply ? ' deleted' : '. Report only, nothing was changed'}`);
    return 0;
};

if (!process.env.DB_URL) {
    console.error('DB_URL is not set (see .env.example)');
    process.exit(1);
}

let exitCode = 1;
try {
    await mongoose.connect(process.env.DB_URL);
    // Never print DB_URL itself: it holds the password.
    console.log(`Database: ${mongoose.connection.name} on ${mongoose.connection.host}\n`);
    exitCode = await (cleanOrphans ? orphans() : migrate());
} catch (err) {
    console.error('Migration stopped:', err.message);
}
await mongoose.disconnect();
process.exit(exitCode);
