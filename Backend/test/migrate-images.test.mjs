import { MongoMemoryServer } from 'mongodb-memory-server';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

// Runs scripts/migrate-images.js against an in-memory MongoDB.
const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const DISK_FILE = `test image, 100% & more ${process.pid}.png`;
const DISK_PATH = path.join(BACKEND, 'uploads', DISK_FILE);

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ok  ', name); }
  else { fail++; console.log('  FAIL', name, extra); }
};

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('greenacre');
const run = (...args) => new Promise((resolve) => {
  execFile(process.execPath, ['scripts/migrate-images.js', ...args], { cwd: BACKEND, env: { ...process.env, DB_URL: uri } },
    (err, stdout, stderr) => resolve({ code: err ? err.code : 0, out: stdout + stderr }));
});

try {
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const posts = db.collection('posts'), images = db.collection('images');
  const updatedAt = new Date('2026-01-01');
  fs.writeFileSync(DISK_PATH, PNG);

  const ids = {};
  const add = async (key, doc) => { ids[key] = (await posts.insertOne({ user: new mongoose.Types.ObjectId(), updatedAt, ...doc })).insertedId; };
  await add('base64', { file: `data:image/png;base64,${PNG.toString('base64')}` });
  await add('disk', { file: `/uploads/${DISK_FILE}` });
  await add('gone', { file: '/uploads/not-there.png' });
  await add('sample', { file: '/uploads/seed-land.jpeg' });
  await add('none', {});
  await add('done', { file: '/uploads/old.png', images: [`/api/image/${'a'.repeat(32)}`] });
  await add('mixed', { images: [`/api/image/${'b'.repeat(32)}`, `data:image/png;base64,${PNG.toString('base64')}`] });
  await add('notImage', { file: `data:image/png;base64,${Buffer.from('hello, not an image').toString('base64')}` });
  await add('huge', { file: `data:image/png;base64,${Buffer.concat([PNG, Buffer.alloc(11 * 1024 * 1024)]).toString('base64')}` });
  await db.collection('auctions').insertOne({ file: '/uploads/seed-cheap.jpeg' });
  await db.collection('articles').insertOne({ file: '/uploads/seed-advagri.jpeg' });
  const all = async () => JSON.stringify(await posts.find().toArray());
  const get = (key) => posts.findOne({ _id: ids[key] });

  const before = await all();
  let r = await run('--fill-samples');
  check('report shows what would happen', r.code === 1 && /4 moved, 3 filled with sample photos, 1 missing, 1 failed, 2 records/.test(r.out), r.out);
  check('report names the database but not its address with credentials', /Database: greenacre on 127\.0\.0\.1/.test(r.out) && !r.out.includes('mongodb://'));
  check('report changes nothing', await all() === before && await images.countDocuments() === 0);

  r = await run('--apply');
  check('without --fill-samples, sample files count as missing', /4 moved, 0 filled with sample photos, 4 missing/.test(r.out), r.out);
  r = await run('--apply', '--fill-samples');
  check('second run only fills the samples', /0 moved, 3 filled with sample photos, 1 missing, 1 failed/.test(r.out), r.out);

  const stored = async (doc, i = 0) => images.findOne({ _id: doc.images[i].split('/').pop() });
  for (const key of ['base64', 'disk']) {
    const doc = await get(key);
    const image = doc.images?.length === 1 && await stored(doc);
    check(`${key} image is moved unchanged`, image && Buffer.from(image.data.buffer).equals(PNG) && image.contentType === 'image/png', JSON.stringify(doc.images));
    check(`${key} record keeps its old value and date`, doc.file && +doc.updatedAt === +updatedAt);
  }
  check('file on disk is kept', fs.existsSync(DISK_PATH));
  check('sample photo is filled in', (await stored(await get('sample')))?.contentType === 'image/jpeg');
  check('missing image leaves the record without one', !(await get('gone')).images?.length && (await get('gone')).file === '/uploads/not-there.png');
  check('a file that is not an image is reported and left alone', !(await get('notImage')).images?.length && /failed .*not a JPEG/.test(r.out), r.out);
  check('already migrated record is untouched', (await get('done')).images[0].endsWith('a'.repeat(32)));
  const mixed = await get('mixed');
  check('old value inside the images list is replaced in place', mixed.images[0].endsWith('b'.repeat(32)) && !!(await stored(mixed, 1)), JSON.stringify(mixed.images).slice(0, 200));
  check('auctions and articles are included', (await db.collection('auctions').findOne()).images.length === 1 && (await db.collection('articles').findOne()).images.length === 1);

  const count = await images.countDocuments();
  const after = await all();
  r = await run('--apply', '--fill-samples');
  check('running again changes nothing', /0 moved, 0 filled/.test(r.out) && await images.countDocuments() === count && await all() === after, r.out);

  const day = 24 * 60 * 60 * 1000;
  await images.insertMany([
    { _id: 'c'.repeat(32), data: PNG, contentType: 'image/png', size: PNG.length, createdAt: new Date(Date.now() - 2 * day) },
    { _id: 'd'.repeat(32), data: PNG, contentType: 'image/png', size: PNG.length, createdAt: new Date() },
  ]);
  await images.updateMany({ createdAt: { $gt: new Date(Date.now() - day) }, _id: { $ne: 'd'.repeat(32) } }, { $set: { createdAt: new Date(Date.now() - 2 * day) } });
  r = await run('--clean-orphans');
  check('unused images are only reported', /^1 unused images/m.test(r.out) && await images.countDocuments() === count + 2, r.out);
  r = await run('--clean-orphans', '--apply');
  check('only old unused images are deleted', await images.countDocuments() === count + 1 && !(await images.findOne({ _id: 'c'.repeat(32) })), r.out);
  r = await run('--aply');
  check('a mistyped option stops the script', r.code === 1 && /Unknown option/.test(r.out));
} catch (e) {
  fail++;
  console.error('Test crashed:', e);
} finally {
  fs.rmSync(DISK_PATH, { force: true });
  await mongoose.disconnect();
  await mongo.stop();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
