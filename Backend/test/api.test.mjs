import { MongoMemoryServer } from 'mongodb-memory-server';
import { spawn } from 'child_process';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

// API integration test: starts the real server against an in-memory MongoDB.
// Email and Stripe are not available here, so those calls are expected to fail
// gracefully (the end-to-end suite in /e2e covers them with fakes).
const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.TEST_PORT) || 2099;
const BASE = `http://localhost:${PORT}`;
const SECRET = 'test-secret';

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ok  ', name); }
  else { fail++; console.log('  FAIL', name, extra); }
};

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('greenacre');

const server = spawn(process.execPath, ['index.js'], {
  cwd: BACKEND,
  env: { ...process.env, DB_URL: uri, JWT_SECRET: SECRET, PORT: String(PORT), EMAIL_USER: 'x@example.com', EMAIL_APP_PASS: 'x', STRIPE_KEY: 'sk_test_invalid', CLIENT_URL: 'http://localhost:3000', DEV_MODE: 'false' },
});
let serverLog = '';
server.stdout.on('data', d => { serverLog += d; });
server.stderr.on('data', d => { serverLog += d; });
let exited = false;
server.on('exit', () => { exited = true; });

for (let i = 0; i < 100 && !serverLog.includes('Server is running'); i++) await new Promise(r => setTimeout(r, 100));

await mongoose.connect(uri);
const db = mongoose.connection.db;

const api = async (method, path, { token, json, form, raw } = {}) => {
  const headers = {};
  if (token) headers.Authorization = token;
  let body;
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (raw !== undefined) { headers['Content-Type'] = 'application/json'; body = raw; }
  if (form) body = form;
  const res = await fetch(BASE + path, { method, headers, body });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
};

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const formWith = (fields, ...files) => {
  const f = new FormData();
  Object.entries(fields).forEach(([k, v]) => f.append(k, v));
  files.forEach((file) => f.append('images', new Blob([file.buf], { type: file.type }), file.name));
  return f;
};
// A valid PNG with extra bytes at the end, so each test image is different.
const png = (tag) => ({ buf: Buffer.concat([PNG, Buffer.from(tag)]), type: 'image/png', name: `${tag}.png` });
const PW = 'Passw0rd!x';

try {
  console.log('\nUsers / auth');
  let r = await api('POST', '/api/user/register', { json: { name: 'Admin', email: 'admin@t.com', phone: 9999999999, password: PW } });
  check('first user registers as admin', r.status === 201 && r.data.role === 'admin', JSON.stringify(r.data));
  check('register response has no password', r.data.password === undefined);
  r = await api('POST', '/api/user/register', { json: { name: 'Seller', email: 'seller@t.com', phone: 8888888888, password: PW, role: 'admin' } });
  check('client cannot self-assign role on register', r.status === 201 && r.data.role === 'user', JSON.stringify(r.data));
  const sellerId = r.data._id;
  r = await api('POST', '/api/user/register', { json: { name: 'Buyer', email: 'buyer@t.com', phone: 7777777777, password: PW } });
  const buyerId = r.data._id;

  const login = async (email, password = PW) => (await api('POST', '/api/user/login', { json: { email, password } })).data.token;
  const admin = await login('admin@t.com');
  const seller = await login('seller@t.com');
  let buyer = await login('buyer@t.com');
  check('logins return tokens', admin && seller && buyer);

  r = await api('GET', '/api/user/account', { token: seller });
  check('my account hides password', r.status === 200 && r.data.password === undefined && r.data.email === 'seller@t.com');
  r = await api('GET', '/api/user/account', { token: 'Bearer ' + seller });
  check('Bearer token format accepted', r.status === 200);
  r = await api('GET', '/api/user/accounts', { token: seller });
  check('user list forbidden to normal users', r.status === 403);
  r = await api('GET', '/api/user/accounts', { token: admin });
  check('user list for admin hides passwords', r.status === 200 && r.data.length === 3 && r.data.every(u => u.password === undefined));

  r = await api('PUT', `/api/user/role/${sellerId}`, { token: admin, json: { role: 'moderator', email: 'hijack@t.com', password: 'x' } });
  check('changeRole only changes role', r.status === 200 && r.data.role === 'moderator' && r.data.email === 'seller@t.com', JSON.stringify(r.data));
  r = await api('PUT', `/api/user/role/${sellerId}`, { token: admin, json: { role: 'superuser' } });
  check('changeRole rejects unknown role', r.status === 400);
  await api('PUT', `/api/user/role/${sellerId}`, { token: admin, json: { role: 'user' } });
  r = await api('GET', '/api/user/not-an-id', { token: admin });
  check('invalid ObjectId -> 400', r.status === 400);

  console.log('\nForgot password');
  r = await api('PUT', '/api/user/reset-forget-password', { json: { email: 'buyer@t.com', newPassword: 'Hacked1!xx' } });
  check('reset without token rejected', r.status === 400);
  const forged = jwt.sign({ userId: buyerId, purpose: 'password-reset' }, SECRET, { expiresIn: '5m' });
  r = await api('PUT', '/api/user/reset-forget-password', { json: { email: 'buyer@t.com', resetToken: forged, newPassword: 'Hacked1!xx' } });
  check('reset with token signed by plain JWT_SECRET rejected', r.status === 400);
  r = await api('POST', '/api/user/forget-password', { json: { email: 'nobody@t.com' } });
  check('unknown email gets generic 200', r.status === 200);
  r = await api('POST', '/api/user/forget-password', { json: { email: 'buyer@t.com' } });
  check('known email: mail send attempted (fails in test -> 500, no crash)', r.status === 500 || r.status === 200, r.status);
  const stored = await db.collection('users').findOne({ email: 'buyer@t.com' });
  check('OTP stored only as hash', typeof stored.otpHash === 'string' && stored.otpHash.length === 64 && stored.otpSendMail === undefined);
  await db.collection('users').updateOne({ email: 'buyer@t.com' }, { $set: { otpHash: crypto.createHash('sha256').update('123456').digest('hex'), otpExpiresAt: Date.now() + 60000, otpAttempts: 0 } });
  r = await api('PUT', '/api/user/otp-verification', { json: { email: 'buyer@t.com', otp: '000000' } });
  check('wrong OTP rejected', r.status === 400);
  r = await api('PUT', '/api/user/otp-verification', { json: { email: 'buyer@t.com', otp: '123456' } });
  check('correct OTP returns resetToken', r.status === 200 && r.data.resetToken, JSON.stringify(r.data));
  const resetToken = r.data.resetToken;
  r = await api('PUT', '/api/user/otp-verification', { json: { email: 'buyer@t.com', otp: '123456' } });
  check('OTP is single-use', r.status === 400);
  r = await api('PUT', '/api/user/reset-forget-password', { json: { email: 'seller@t.com', resetToken, newPassword: 'NewPass1!x' } });
  check('reset token bound to its own account', r.status === 400);
  r = await api('PUT', '/api/user/reset-forget-password', { json: { email: 'buyer@t.com', resetToken, newPassword: 'NewPass1!x' } });
  check('reset with valid token succeeds', r.status === 200, JSON.stringify(r.data));
  r = await api('PUT', '/api/user/reset-forget-password', { json: { email: 'buyer@t.com', resetToken, newPassword: 'Other1!xyz' } });
  check('reset token is single-use', r.status === 400);
  buyer = await login('buyer@t.com', 'NewPass1!x');
  check('can log in with new password', !!buyer);

  console.log('\nImages');
  const imageId = 'ab'.repeat(16);
  await db.collection('images').insertOne({ _id: imageId, data: PNG, contentType: 'image/png', size: PNG.length });
  const img = await fetch(`${BASE}/api/image/${imageId}`);
  const imgBytes = Buffer.from(await img.arrayBuffer());
  check('stored image is served byte for byte', img.status === 200 && imgBytes.equals(PNG), String(img.status));
  check('image has type, cache and nosniff headers', img.headers.get('content-type') === 'image/png' && /max-age=31536000.*immutable/.test(img.headers.get('cache-control')) && img.headers.get('x-content-type-options') === 'nosniff');
  r = await api('GET', `/api/image/${'cd'.repeat(16)}`);
  check('unknown image -> 404', r.status === 404);
  r = await api('GET', '/api/image/not-an-id');
  check('malformed image id -> 404', r.status === 404);
  await db.collection('images').deleteMany({});

  console.log('\nUploads + properties');
  const imageCount = () => db.collection('images').countDocuments();
  const IMAGE_PATH = /^\/api\/image\/[0-9a-f]{32}$/;
  const imageText = async (p) => Buffer.from(await (await fetch(BASE + p)).arrayBuffer()).subarray(PNG.length).toString();
  const propFields = { type: 'sell', propertyType: 'farmLand', mapLocation: '17.1,78.2', description: 'Nice farm land here', state: 'Telangana', city: 'Medak', pincode: '502001', address: 'Village road 1', area: '10', unitMeasurement: 'acre', ownerShip: 'individual', price: '1000000', approved: 'true', views: '500' };
  r = await api('POST', '/api/property/post-property', { form: formWith(propFields, { buf: PNG, type: 'image/png', name: '../../evil.png' }) });
  check('anonymous upload rejected', r.status === 401);
  check('anonymous upload stores no image', await imageCount() === 0);
  r = await api('POST', '/api/property/post-property', { token: seller, form: formWith(propFields, { buf: Buffer.from('#!/bin/sh'), type: 'text/plain', name: 'x.sh' }) });
  check('non-image upload rejected with 400', r.status === 400, JSON.stringify(r.data));
  r = await api('POST', '/api/property/post-property', { token: seller, form: formWith(propFields, { buf: PNG, type: 'image/png', name: '../../evil.png' }) });
  check('property created', r.status === 201, JSON.stringify(r.data));
  const post = r.data;
  check('upload gets a random image path', post.images.length === 1 && IMAGE_PATH.test(post.images[0]), JSON.stringify(post.images));
  check('client cannot set approved/views', post.approved === false && post.views === 0);

  r = await api('GET', '/api/property/posts');
  check('public list hides unapproved', r.status === 200 && r.data.length === 0);
  r = await api('GET', '/api/property/posts', { token: admin });
  check('staff list includes unapproved', r.data.length === 1);
  r = await api('GET', `/api/property/post/${post._id}`);
  check('unapproved post hidden from public', r.status === 404);
  r = await api('GET', `/api/property/post/${post._id}`, { token: seller });
  check('owner can see own unapproved post', r.status === 200);
  r = await api('GET', '/api/property/my-properties', { token: buyer });
  check('empty list returns 200 []', r.status === 200 && Array.isArray(r.data) && r.data.length === 0);
  await api('PUT', `/api/property/approve/${post._id}`, { token: admin });
  r = await api('GET', `/api/property/post/${post._id}`);
  check('approved post visible to public', r.status === 200);
  r = await api('PUT', `/api/property/views/${post._id}`);
  check('views endpoint responds', r.status === 200 && r.data.views === 1, JSON.stringify(r.data));

  r = await api('PUT', `/api/property/edit/${post._id}`, { token: buyer, form: formWith({ price: '1' }) });
  check("cannot edit someone else's post", r.status === 404);
  r = await api('PUT', `/api/property/edit/${post._id}`, { token: seller, form: formWith({ price: '0', state: 'Andhra Pradesh' }) });
  check('partial edit can set 0 and state', r.status === 200 && r.data.price === 0 && r.data.state === 'Andhra Pradesh' && r.data.city === 'Medak', JSON.stringify(r.data));
  r = await api('PUT', `/api/property/edit/${post._id}`, { token: seller, form: formWith({ price: 'abc' }) });
  check('edit validation enforced', r.status === 400);
  r = await api('PUT', `/api/property/edit/${post._id}`, { token: seller, form: formWith({}, { buf: PNG, type: 'image/png', name: 'new.png' }) });
  check('replacing image deletes the old one', r.status === 200 && r.data.images.length === 1 && r.data.images[0] !== post.images[0] && await imageCount() === 1);
  r = await api('DELETE', `/api/property/post-delete/${post._id}`, { token: seller });
  check('delete removes the image', r.status === 200 && await imageCount() === 0);

  console.log('\nSeveral images per listing');
  const createPost = (token, ...files) => api('POST', '/api/property/post-property', { token, form: formWith(propFields, ...files) });
  const editPost = (id, fields, ...files) => api('PUT', `/api/property/edit/${id}`, { token: seller, form: formWith(fields, ...files) });
  r = await createPost(seller, png('a'), png('b'), png('c'));
  const multi = r.data;
  check('several images keep their order', r.status === 201 && (await Promise.all(multi.images.map(imageText))).join() === 'a,b,c', JSON.stringify(r.data));
  r = await createPost(seller, ...['1', '2', '3', '4', '5', '6'].map(png));
  check('more than 5 images -> 400', r.status === 400 && /up to 5/.test(r.data.error), JSON.stringify(r.data));
  r = await createPost(seller, { buf: Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]), type: 'image/png', name: 'big.png' });
  check('image over 2 MB -> 400', r.status === 400 && /2 MB/.test(r.data.error), JSON.stringify(r.data));
  r = await createPost(seller, { buf: Buffer.from('<script>alert(1)</script>'), type: 'image/png', name: 'fake.png' });
  check('text file renamed to .png -> 400', r.status === 400, JSON.stringify(r.data));
  r = await api('POST', '/api/property/post-property', { token: seller, form: formWith({ type: 'sell' }, png('x')) });
  check('invalid listing stores no image', r.status === 400 && await imageCount() === 3);
  const list = await api('GET', '/api/property/posts', { token: admin });
  check('lists hold image paths, not image data', JSON.stringify(list.data).length < 2000 * list.data.length);

  const [imgA, imgB, imgC] = multi.images;
  r = await editPost(multi._id, { price: '5' });
  check('edit without images leaves them alone', r.status === 200 && r.data.images.join() === multi.images.join());
  r = await editPost(multi._id, { imageOrder: JSON.stringify(['new:0', imgC, imgA]) }, png('d'));
  check('edit can add, remove and reorder', r.status === 200 && (await Promise.all(r.data.images.map(imageText))).join() === 'd,c,a', JSON.stringify(r.data));
  check('image dropped in an edit is deleted', await imageCount() === 3 && (await api('GET', imgB)).status === 404);

  const other = (await createPost(buyer, png('other'))).data;
  r = await editPost(multi._id, { imageOrder: JSON.stringify([other.images[0]]) });
  check("cannot take another listing's image", r.status === 400 && (await api('GET', other.images[0])).status === 200);
  for (const [name, order, files] of [
    ['not JSON', 'nope', []], ['not a list', '{"a":1}', []], ['not strings', '[1]', []],
    ['repeated image', JSON.stringify([imgA, imgA]), []], ['missing upload', '["new:0"]', []],
    ['unused upload', JSON.stringify([imgA]), [png('e')]],
    ['too many in total', JSON.stringify([imgA, imgC, 'new:0', 'new:1', 'new:2', 'new:3']), ['e', 'f', 'g', 'h'].map(png)],
  ]) {
    r = await editPost(multi._id, { imageOrder: order }, ...files);
    check(`bad imageOrder rejected: ${name}`, r.status === 400, JSON.stringify(r.data));
  }
  check('rejected edits store nothing', await imageCount() === 4);
  r = await editPost(multi._id, { imageOrder: '[]' });
  check('all images can be removed', r.status === 200 && r.data.images.length === 0 && await imageCount() === 1);
  await api('DELETE', `/api/property/post-delete/${multi._id}`, { token: seller });
  await api('DELETE', `/api/property/post-delete/${other._id}`, { token: buyer });

  console.log('\nAuctions + bidding');
  const now = Date.now();
  const aFields = { title: 'Mango farm', description: 'Ten acres', category: 'farmLand', startDate: new Date(now - 3600e3).toISOString(), endDate: new Date(now + 3600e3).toISOString(), startBid: '1000', approved: 'true' };
  r = await api('POST', '/api/auction/create', { token: seller, form: formWith(aFields, png('a1'), png('a2')) });
  check('auction created unapproved, with images', r.status === 201 && r.data.approved === false && r.data.images.length === 2);
  const auction = r.data;
  r = await api('GET', `/api/auction/get/${auction._id}`);
  check('unapproved auction hidden from public', r.status === 404);
  r = await api('POST', '/api/bidder/create', { token: buyer, json: { auction: auction._id, bid: 5000 } });
  check('bid without subscription -> 402', r.status === 402, JSON.stringify(r.data));
  await db.collection('payments').insertOne({ user: new mongoose.Types.ObjectId(buyerId), amount: 299, paymentStatus: 'success', transactionId: 'cs_test', createdAt: new Date() });
  r = await api('POST', '/api/bidder/create', { token: buyer, json: { auction: auction._id, bid: 5000 } });
  check('bid on unapproved auction rejected', r.status === 400, JSON.stringify(r.data));
  await api('PUT', `/api/auction/approve/${auction._id}`, { token: admin });
  r = await api('POST', '/api/bidder/create', { token: buyer, json: { auction: auction._id, bid: 500 } });
  check('bid below start bid rejected', r.status === 400 && /1000/.test(r.data.error), JSON.stringify(r.data));
  r = await api('POST', '/api/bidder/create', { token: buyer, json: { auction: auction._id, bid: 1500 } });
  check('valid bid accepted', r.status === 201, JSON.stringify(r.data));
  const bidId = r.data._id;
  r = await api('POST', '/api/bidder/create', { token: buyer, json: { auction: auction._id, bid: 1500 } });
  check('bid not above highest rejected', r.status === 400);
  r = await api('POST', '/api/bidder/create', { token: seller, json: { auction: auction._id, bid: 9999 } });
  check('owner cannot bid on own auction', r.status === 400);
  r = await api('PUT', `/api/bidder/edit/${bidId}`, { token: buyer, json: { bid: 2000 } });
  check('raising own bid allowed', r.status === 200, JSON.stringify(r.data));
  r = await api('PUT', `/api/auction/edit/${auction._id}`, { token: seller, form: formWith({ startBid: '1' }) });
  check('owner cannot edit auction after bids', r.status === 400);
  r = await api('GET', `/api/bidder/get/${bidId}`, { token: buyer });
  check('populated bid hides user password', r.status === 200 && r.data.user && r.data.user.password === undefined);

  r = await api('PUT', `/api/auction/final-bid/${auction._id}`, { token: admin });
  check('cannot finalize before end', r.status === 400);
  r = await api('PUT', `/api/auction/final-bid/${auction._id}`, { token: seller });
  check('normal user cannot finalize', r.status === 403);
  await db.collection('auctions').updateOne({ _id: new mongoose.Types.ObjectId(auction._id) }, { $set: { endDate: new Date(now - 1000) } });
  r = await api('POST', '/api/bidder/create', { token: buyer, json: { auction: auction._id, bid: 99999 } });
  check('bid after end rejected', r.status === 400);
  r = await api('PUT', `/api/auction/final-bid/${auction._id}`, { token: admin, json: { highestBid: 999999, bidderName: 'Mallory', email: 'evil@t.com' } });
  check('winner computed server-side (ignores body)', r.status === 200 && r.data.auction.finalBid === 2000 && r.data.auction.bidderName === 'Buyer', JSON.stringify(r.data));
  check('mail failure does not lose result', r.data.emailSent === false);
  r = await api('PUT', `/api/auction/final-bid/${auction._id}`, { token: admin });
  check('cannot finalize twice', r.status === 409);
  r = await api('DELETE', `/api/bidder/delete/${bidId}`, { token: admin });
  check('bid delete works (no .remove crash)', r.status === 200, JSON.stringify(r.data));

  console.log('\nPayments');
  r = await api('GET', '/api/payment/my-status', { token: buyer });
  check('my-status shows success for subscriber', r.status === 200 && r.data.paymentStatus === 'success');
  r = await api('GET', '/api/payment/my-status', { token: seller });
  check('my-status "none" for non-subscriber', r.status === 200 && r.data.paymentStatus === 'none');
  r = await api('GET', '/api/payment/get-all', { token: buyer });
  check('all payments forbidden to users', r.status === 403);
  r = await api('PUT', '/api/payment/verify/cs_test', { token: seller });
  check("cannot verify someone else's payment", r.status === 404);
  r = await api('POST', '/api/payment/create', { token: seller });
  check('stripe failure handled as 500 (no crash)', r.status === 500);

  console.log('\nArticles + misc');
  r = await api('POST', '/api/article/create', { token: buyer, form: formWith({ title: 't', body: 'b', category: 'c' }, { buf: PNG, type: 'image/png', name: 'a.png' }) });
  check('user cannot create article', r.status === 403);
  r = await api('GET', '/api/article/get-all');
  check('empty article list -> 200 []', r.status === 200 && r.data.length === 0);
  r = await api('GET', `/api/article/get/${new mongoose.Types.ObjectId()}`);
  check('missing article -> 404', r.status === 404);
  r = await api('POST', '/api/article/create', { token: admin, form: formWith({ title: 't', body: 'b', category: 'c' }, png('one'), png('two')) });
  check('article takes one image only', r.status === 400 && /up to 1 image$/.test(r.data.error), JSON.stringify(r.data));
  r = await api('POST', '/api/article/create', { token: admin, form: formWith({ title: 't', body: 'b', category: 'c' }, png('one')) });
  check('article created with image', r.status === 201 && r.data.images.length === 1, JSON.stringify(r.data));
  r = await api('DELETE', `/api/article/delete/${r.data._id}`, { token: admin });
  check('article delete removes its image', r.status === 200 && await imageCount() === 2);
  r = await api('DELETE', `/api/auction/delete/${auction._id}`, { token: seller });
  check('auction delete removes its images', r.status === 200 && await imageCount() === 0);
  r = await api('POST', '/api/user/login', { raw: '{bad json' });
  check('malformed JSON -> 400', r.status === 400);
  r = await api('GET', '/api/dev/users');
  check('dev tools not mounted when DEV_MODE is off', r.status === 404);
  check('server still running', !exited);
} catch (e) {
  fail++;
  console.error('Test crashed:', e);
} finally {
  server.kill();
  await mongoose.disconnect();
  await mongo.stop();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) console.log('--- server log ---\n' + serverLog.slice(-3000));
  process.exit(fail ? 1 : 0);
}
