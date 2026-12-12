// End-to-end browser test of Green Acre: real backend + real frontend build,
// in-memory MongoDB, fake Stripe + fake mailer (test-only module hooks in ./fakes).
// Run: npm run setup (once), npm run build-app (after frontend changes), npm test
import { MongoMemoryServer } from 'mongodb-memory-server';
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKEND = path.resolve(HERE, '../Backend');
const BUILD = path.join(HERE, '.build');
const OUT = path.join(HERE, '.output');
const { default: mongoose } = await import(pathToFileURL(path.join(BACKEND, 'node_modules/mongoose/index.js')).href);
if (!fs.existsSync(path.join(BUILD, 'index.html'))) {
  console.error('No frontend build found: run "npm run build-app" first.');
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });
const API = 'http://localhost:2099';
const WEB = 'http://localhost:3099';
const MAIL = `${OUT}/mails.jsonl`;
const STRIPE_CTRL = `${OUT}/stripe-outcome.txt`;
const SHOTS = `${OUT}/screenshots`;
const IMG = `${OUT}/test-image.png`;
fs.rmSync(SHOTS, { recursive: true, force: true }); fs.mkdirSync(SHOTS);
fs.writeFileSync(MAIL, ''); fs.writeFileSync(STRIPE_CTRL, 'paid');
fs.writeFileSync(IMG, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));

// A large photo as a phone saves it: stored sideways, with an EXIF block that says so.
const PHOTO = path.join(path.dirname(IMG), 'phone.jpg');
const FAKE_IMG = path.join(path.dirname(IMG), 'fake.png');
const plainJpeg = fs.readFileSync(path.join(BACKEND, '../FrontEnd/my-app/src/bgImgs/homebg.jpg'));
const tiff = Buffer.from('4d4d002a00000008000101120003000000010006000000000000', 'hex'); // orientation 6: turn 90° clockwise
const exif = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff, Buffer.from('SECRET-GPS')]);
const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0, exif.length + 2]), exif]);
fs.writeFileSync(PHOTO, Buffer.concat([plainJpeg.subarray(0, 2), app1, plainJpeg.subarray(2)]));
fs.writeFileSync(FAKE_IMG, 'not an image');

const results = []; // { area, name, ok, detail }
const issues = [];  // console / network problems seen during steps
let area = '';

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('greenacre');

const procs = [];
const start = (args, opts, ready) => new Promise((resolve) => {
  const p = spawn(process.execPath, args, opts); procs.push(p);
  let log = ''; p.stdout.on('data', d => { log += d; if (log.includes(ready)) resolve(p); }); p.stderr.on('data', d => { log += d; });
  p.getLog = () => log;
});
const backend = await start(['--import', pathToFileURL(path.join(HERE, 'fakes/preload.mjs')).href, 'index.js'], {
  cwd: BACKEND,
  env: { ...process.env, DB_URL: uri, JWT_SECRET: 'e2e-secret', PORT: '2099', CLIENT_URL: WEB, DEV_MODE: 'false', EMAIL_USER: 'noreply@test', EMAIL_APP_PASS: 'x', STRIPE_KEY: 'sk_fake', FAKE_MAIL_FILE: MAIL, FAKE_STRIPE_CONTROL: STRIPE_CTRL },
}, 'Server is running');
await start([path.join(HERE, 'spa.mjs'), BUILD, '3099'], {}, 'spa on');

await mongoose.connect(uri);
const db = mongoose.connection.db;
const browser = await chromium.launch();

const PW = 'Passw0rd!x';
const users = {
  admin: { name: 'Asha Admin', phone: '9000000001', email: 'admin@e2e.test' },
  seller: { name: 'Sanjay Seller', phone: '9000000002', email: 'seller@e2e.test' },
  buyer: { name: 'Bina Buyer', phone: '9000000003', email: 'buyer@e2e.test' },
  mod: { name: 'Mohan Mod', phone: '9000000004', email: 'mod@e2e.test' },
};

// One browser context per person, with listeners that record problems.
const newPage = async (who) => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.who = who;
  page.on('pageerror', e => issues.push({ area, who, kind: 'page error', detail: e.message }));
  page.on('console', m => { if (m.type() === 'error') issues.push({ area, who, kind: 'console', detail: m.text().slice(0, 300) }); });
  page.on('response', r => {
    if (r.url().startsWith(API) && r.status() >= 400) issues.push({ area, who, kind: `HTTP ${r.status()}`, detail: `${r.request().method()} ${r.url().replace(API, '')}` });
  });
  page.on('requestfailed', r => issues.push({ area, who, kind: 'request failed', detail: `${r.url().slice(0, 120)} (${r.failure()?.errorText})` }));
  return page;
};

let shotN = 0;
const step = async (page, name, fn) => {
  try {
    await fn();
    results.push({ area, name, ok: true });
  } catch (e) {
    const file = `${String(++shotN).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '_').slice(0, 50)}.png`;
    if (page) await page.screenshot({ path: `${SHOTS}/${file}`, fullPage: true }).catch(() => {});
    results.push({ area, name, ok: false, detail: e.message.split('\n')[0].slice(0, 220) + (page ? `  [shot: ${file}]` : '') });
  }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
const go = (page, p) => page.goto(WEB + p, { waitUntil: 'networkidle' });
const toast = async (page, re, timeout = 6000) => {
  const t = page.locator('.Toastify__toast', { hasText: re }).first();
  await t.waitFor({ timeout });
  return t.textContent();
};
const settle = (page, ms = 600) => page.waitForTimeout(ms);
const lastMail = (to) => fs.readFileSync(MAIL, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse).filter(m => m.to === to).pop();

const register = async (page, u) => {
  await go(page, '/register');
  await page.fill('#name', u.name); await page.fill('#phone', u.phone);
  await page.fill('#email', u.email); await page.fill('#password', PW);
  await page.click('button[type=submit]');
  await page.waitForURL('**/login', { timeout: 8000 });
};
const login = async (page, email, password = PW) => {
  await go(page, '/login');
  await page.fill('#email', email); await page.fill('#password', password);
  await page.click('button[type=submit]');
  await page.waitForURL(WEB + '/', { timeout: 8000 });
  await settle(page);
};
const routeRenders = async (page, p, expectText) => {
  await go(page, p);
  await settle(page, 300);
  const body = await page.locator('body').innerText();
  expect(body.trim().length > 50, `page ${p} looks empty`);
  if (expectText) expect(new RegExp(expectText, 'i').test(body), `"${expectText}" not found on ${p}`);
};

try {
  // ---------------------------------------------------------------- public
  area = 'Public pages (logged out)';
  const anon = await newPage('visitor');
  for (const [p, text] of [['/', 'Green Acre|Agri|farm'], ['/home', 'Property Type'], ['/auctions', 'Active Auctions'], ['/articles', ''],     ['/area-converter', 'Area Converter'], ['/rent-receipt', 'Rent Receipt'], ['/about', ''], ['/faq', ''], ['/terms', ''], ['/login', 'Login'], ['/register', 'Register'], ['/forgot-password', 'Forgot Password'], ['/forbidden', '']]) {
    await step(anon, `renders ${p}`, () => routeRenders(anon, p, text));
  }
  await step(anon, 'navbar hides Completed Auctions when logged out', async () => {
    await go(anon, '/');
    expect(await anon.locator('a[href="/completed-auctions"]').count() === 0, 'link shown to visitors');
  });
  for (const p of ['/completed-auctions', '/property', '/auction', '/profile', '/my-properties', '/my-auctions', '/admin-dashboard', '/list-users', '/article']) {
    await step(anon, `protected ${p} redirects to /login`, async () => { await go(anon, p); expect(anon.url().endsWith('/login'), `ended at ${anon.url()}`); });
  }

  // ---------------------------------------------------------------- auth
  area = 'Register / login / logout';
  const admin = await newPage('admin');
  await step(admin, 'register shows validation errors on empty submit', async () => {
    await go(admin, '/register'); await admin.click('button[type=submit]');
    // inputs are "required": the browser blocks the submit natively
    expect(admin.url().endsWith('/register') && await admin.locator('#name:invalid').count() === 1, 'empty form was submitted');
    await admin.fill('#name', 'A'); await admin.fill('#phone', '12'); await admin.fill('#email', 'x@y.z'); await admin.fill('#password', 'weak');
    await admin.click('button[type=submit]');
    await admin.locator('.invalid-feedback').first().waitFor({ timeout: 3000 });
  });
  await step(admin, 'first user registers via UI', () => register(admin, users.admin));
  await step(admin, 'duplicate email is rejected', async () => {
    await go(admin, '/register');
    await admin.fill('#name', 'Dup'); await admin.fill('#phone', '9000000009'); await admin.fill('#email', users.admin.email); await admin.fill('#password', PW);
    await admin.click('button[type=submit]');
    await toast(admin, /./);
    expect(admin.url().endsWith('/register'), 'navigated away despite duplicate email');
  });
  await step(admin, 'wrong password shows error', async () => {
    await go(admin, '/login'); await admin.fill('#email', users.admin.email); await admin.fill('#password', 'Wrong1!pass');
    await admin.click('button[type=submit]'); await toast(admin, /invalid/i);
  });
  await step(admin, 'admin logs in, sees Admin Dashboard link', async () => {
    await login(admin, users.admin.email);
    await admin.getByRole('link', { name: 'Admin Dashboard' }).waitFor({ timeout: 4000 });
  });
  const seller = await newPage('seller');
  const buyer = await newPage('buyer');
  const mod = await newPage('moderator');
  await step(seller, 'seller registers + logs in', async () => { await register(seller, users.seller); await login(seller, users.seller.email); });
  await step(buyer, 'buyer registers + logs in', async () => { await register(buyer, users.buyer); await login(buyer, users.buyer.email); });
  await step(mod, 'moderator-to-be registers', () => register(mod, users.mod));
  await step(seller, 'normal user gets /forbidden on admin pages', async () => { await go(seller, '/admin-dashboard'); await settle(seller); expect(seller.url().endsWith('/forbidden'), `ended at ${seller.url()}`); });
  await step(null, 'registered roles are correct in DB', async () => {
    const roles = Object.fromEntries((await db.collection('users').find().toArray()).map(u => [u.email, u.role]));
    expect(roles[users.admin.email] === 'admin' && roles[users.seller.email] === 'user', JSON.stringify(roles));
  });

  // ---------------------------------------------------------------- admin users
  area = 'Admin: users & roles';
  await step(admin, 'admin dashboard shows counts', async () => { await routeRenders(admin, '/admin-dashboard', 'Overview'); });
  await step(admin, 'list users shows all 4', async () => {
    await go(admin, '/list-users'); await settle(admin);
    expect(await admin.locator('.user-row').count() === 4, 'expected 4 users listed');
  });
  await step(admin, 'promote user to moderator via dropdown', async () => {
    const row = admin.locator('.user-row', { hasText: users.mod.email });
    await row.locator('select').selectOption('moderator'); await settle(admin);
    const u = await db.collection('users').findOne({ email: users.mod.email });
    expect(u.role === 'moderator', `role is ${u.role}`);
  });
  await step(mod, 'moderator logs in, sees Moderator Dashboard', async () => {
    await login(mod, users.mod.email);
    await mod.getByRole('link', { name: 'Moderator Dashboard' }).waitFor({ timeout: 4000 });
    await routeRenders(mod, '/moderator-dashboard');
  });

  // ---------------------------------------------------------------- properties
  area = 'Properties';
  await step(seller, 'create property via form with image', async () => {
    await go(seller, '/property');
    const f = seller.locator('form');
    // 6-step wizard: purpose → details → address → map → photo & price → review
    await f.getByText('For Sale', { exact: true }).click();
    await f.getByText('Farm Land', { exact: true }).click();
    await f.getByRole('button', { name: 'Next' }).click();
    await f.locator('[name=description]').fill('Fertile farm land with borewell');
    await f.locator('input[name=area]').fill('5');
    await f.locator('select[name=unitMeasurement]').selectOption('acres');
    await f.locator('select[name=ownerShip]').selectOption('owned');
    await f.getByRole('button', { name: 'Next' }).click();
    await f.locator('select[name=state]').selectOption('Telangana');
    await f.locator('select[name=city]').selectOption({ index: 1 });
    await f.locator('input[name=pincode]').fill('502001');
    await f.locator('input[name=address]').fill('Survey 12, Medak');
    await f.getByRole('button', { name: 'Next' }).click();
    await f.locator('.leaflet-container').click(); // drop the pin
    await f.getByRole('button', { name: 'Next' }).click();
    await f.locator('input[type=file]').setInputFiles([IMG, PHOTO]);
    await f.getByText('2 of 5').waitFor({ timeout: 15000 });
    await f.locator('input[name=price]').fill('2500000');
    await f.getByRole('button', { name: 'Next' }).click();
    await f.locator('button[type=submit]').click();
    await toast(seller, /created successfully/i);
    await seller.waitForURL('**/home');
  });
  const prop = await db.collection('posts').findOne({});
  await step(null, 'property saved unapproved with uploaded image', async () => {
    expect(prop && prop.approved === false, 'not saved or already approved');
    expect(prop.images.length === 2 && prop.images.every(p => /^\/api\/image\/[0-9a-f]{32}$/.test(p)), `images=${prop.images}`);
    expect(prop.state === 'Telangana' && prop.price === 2500000, JSON.stringify(prop));
    expect(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(String(prop.mapLocation?.[0])), `mapLocation=${prop.mapLocation}`);
  });
  await step(anon, 'unapproved property not listed publicly', async () => {
    await go(anon, '/home'); await settle(anon);
    expect(await anon.getByText('View Details').count() === 0, 'property visible before approval');
  });
  await step(seller, 'my properties shows it', async () => { await go(seller, '/my-properties'); await seller.getByText('Fertile farm land').first().waitFor({ timeout: 4000 }); });
  await step(seller, 'edit property price', async () => {
    await seller.getByRole('button', { name: 'Edit' }).first().click();
    await seller.locator('input[name=price]').fill('2400000');
    await seller.getByRole('button', { name: 'Update' }).click(); await settle(seller, 1000);
    const p = await db.collection('posts').findOne({ _id: prop._id });
    expect(p.price === 2400000 && p.description === prop.description, `price=${p.price}`);
    expect(p.images.join() === prop.images.join(), 'photos changed by a price edit');
  });
  await step(seller, 'phone photo is shrunk, upright and without its EXIF data', async () => {
    const stored = await db.collection('images').findOne({ _id: prop.images[1].split('/').pop() });
    expect(stored.contentType === 'image/jpeg' && stored.size < 400 * 1024, `${stored.contentType} ${stored.size} bytes`);
    expect(!stored.data.buffer.includes('SECRET-GPS'), 'EXIF data kept');
    const size = await seller.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, API + prop.images[1]);
    expect(size[1] > size[0] && Math.max(...size) <= 1600, `size ${size.join('x')}`); // the original is wider than tall
  });
  const openEdit = async () => {
    await go(seller, '/my-properties');
    await seller.getByRole('button', { name: 'Edit' }).first().click();
    return seller.locator('.modal.show');
  };
  await step(seller, 'edit: add a photo, change the cover, remove one', async () => {
    const m = await openEdit();
    await m.locator('input[type=file]').setInputFiles(PHOTO);
    await m.getByText('3 of 5').waitFor({ timeout: 15000 });
    await m.getByRole('button', { name: 'Make cover photo 2' }).click();
    await m.getByRole('button', { name: 'Remove photo 3' }).click();
    await seller.getByRole('button', { name: 'Update' }).click(); await settle(seller, 1000);
    const p = await db.collection('posts').findOne({ _id: prop._id });
    expect(p.images.join() === [prop.images[1], prop.images[0]].join(), `images=${p.images}`);
    expect(await db.collection('images').countDocuments() === 2, 'removed photo was stored');
  });
  await step(seller, 'edit: removing a stored photo deletes it', async () => {
    const m = await openEdit();
    await m.getByText('2 of 5').waitFor({ timeout: 4000 });
    await m.getByRole('button', { name: 'Remove photo 2' }).click();
    await seller.getByRole('button', { name: 'Update' }).click(); await settle(seller, 1000);
    const p = await db.collection('posts').findOne({ _id: prop._id });
    expect(p.images.join() === prop.images[1] && await db.collection('images').countDocuments() === 1, `images=${p.images}`);
  });
  await step(seller, 'photo picker refuses bad files and more than 5', async () => {
    const m = await openEdit();
    await m.locator('input[type=file]').setInputFiles(FAKE_IMG);
    await m.getByText('fake.png: This image could not be read').waitFor({ timeout: 4000 });
    await m.locator('input[type=file]').setInputFiles(Array(5).fill(0).map((_, i) => ({ name: `${i}.png`, mimeType: 'image/png', buffer: fs.readFileSync(IMG) })));
    await m.getByText('You can add up to 5 photos').waitFor({ timeout: 6000 });
    await m.getByText('5 of 5').waitFor({ timeout: 4000 });
    expect(await m.locator('input[type=file]').count() === 0, 'can still add when full');
    await m.getByRole('button', { name: 'Cancel' }).click();
  });
  await step(seller, 'a rejected upload shows the reason and keeps the form', async () => {
    const m = await openEdit();
    await seller.route('**/api/property/edit/**', r => r.fulfill({ status: 400, headers: { 'access-control-allow-origin': WEB }, contentType: 'application/json', body: '{"error":"Each image must be 2 MB or smaller"}' }));
    await m.locator('input[type=file]').setInputFiles(IMG);
    await m.getByText('2 of 5').waitFor({ timeout: 4000 });
    await seller.getByRole('button', { name: 'Update' }).click();
    await toast(seller, /2 MB or smaller/);
    expect(await m.getByText('2 of 5').count() === 1, 'form lost the photo');
    await seller.unroute('**/api/property/edit/**');
    await m.getByRole('button', { name: 'Cancel' }).click();
  });
  await step(mod, 'moderator approves property', async () => {
    await go(mod, '/all-properties');
    mod.once('dialog', d => d.accept());
    await mod.getByRole('button', { name: 'Approve', exact: true }).first().click(); await settle(mod, 800);
    expect((await db.collection('posts').findOne({ _id: prop._id })).approved === true, 'not approved');
  });
  await step(anon, 'approved property listed + search by state filters', async () => {
    await go(anon, '/home'); await anon.getByText('View Details').first().waitFor({ timeout: 4000 });
    await anon.locator('#state').selectOption('Kerala'); await anon.getByRole('button', { name: 'Search' }).click();
    expect(await anon.getByText('View Details').count() === 0, 'Kerala search still shows Telangana property');
    await anon.locator('#state').selectOption('Telangana'); await anon.getByRole('button', { name: 'Search' }).click();
    expect(await anon.getByText('View Details').count() === 1, 'Telangana search missing property');
  });
  await step(anon, 'property image loads from API', async () => {
    const img = anon.locator(`img[src="${API}${(await db.collection('posts').findOne({ _id: prop._id })).images[0]}"]`).first();
    await img.waitFor({ timeout: 4000 });
    expect(await img.evaluate(i => i.complete && i.naturalWidth > 0), 'image not loaded');
  });
  await step(buyer, 'gallery: thumbnails, arrow keys and full-size view', async () => {
    const extra = await db.collection('images').insertMany([0, 1].map((i) => ({ _id: String(i).repeat(32), data: fs.readFileSync(IMG), contentType: 'image/png' })));
    const paths = Object.values(extra.insertedIds).map((i) => `/api/image/${i}`);
    await db.collection('posts').updateOne({ _id: prop._id }, { $push: { images: { $each: paths } } });
    await go(buyer, '/home'); await buyer.getByText('3 photos').first().waitFor({ timeout: 4000 });
    await go(buyer, `/property/${prop._id}`);
    const g = buyer.locator('.ga-gallery');
    const shown = () => g.locator('.ga-gallery__open img').getAttribute('src');
    await g.getByRole('button', { name: 'Show photo 2' }).click();
    expect(await shown() === API + paths[0], `thumbnail: ${await shown()}`);
    await buyer.keyboard.press('ArrowRight');
    expect(await shown() === API + paths[1], `arrow right: ${await shown()}`);
    await g.getByRole('button', { name: 'Next photo' }).click();
    expect(await shown() === API + prop.images[1], `wraps to the first: ${await shown()}`);
    await g.getByRole('button', { name: 'Enlarge photo' }).click();
    const box = buyer.locator('.ga-lightbox'); await box.waitFor(); await settle(buyer, 400);
    await buyer.keyboard.press('ArrowLeft');
    await box.getByText('(3 of 3)').waitFor({ timeout: 2000 });
    await buyer.keyboard.press('Escape'); await box.waitFor({ state: 'detached' });
  });
  await step(buyer, 'missing images: the rest still show, none left shows the placeholder', async () => {
    await db.collection('images').deleteOne({ _id: '0'.repeat(32) });
    // an id that was never served: deleted images can still be in the browser's cache
    await db.collection('posts').updateOne({ _id: prop._id }, { $set: { 'images.1': '/api/image/' + '2'.repeat(32) } });
    await go(buyer, `/property/${prop._id}`); await settle(buyer);
    expect(await buyer.locator('.ga-gallery__thumb').count() === 2, 'missing photo still listed');
    await db.collection('posts').updateOne({ _id: prop._id }, { $set: { images: ['/api/image/' + '2'.repeat(32)] } });
    await go(buyer, `/property/${prop._id}`); await buyer.getByText('No photo provided').waitFor({ timeout: 4000 });
    await go(buyer, '/home'); await buyer.locator('.ga-prop-card .ga-media-placeholder').first().waitFor({ timeout: 4000 });
    await db.collection('posts').updateOne({ _id: prop._id }, { $set: { images: [prop.images[1]] } });
    await db.collection('images').deleteOne({ _id: '1'.repeat(32) });
  });
  await step(buyer, 'property details + view owner details', async () => {
    await go(buyer, `/property/${prop._id}`);
    await buyer.getByRole('button', { name: /owner/i }).click();
    await buyer.getByText(users.seller.email).waitFor({ timeout: 4000 });
    await settle(buyer);
    expect((await db.collection('posts').findOne({ _id: prop._id })).views === 1, 'views not incremented');
  });

  // ---------------------------------------------------------------- articles
  area = 'Articles';
  await step(admin, 'create article with image', async () => {
    await go(admin, '/article');
    await admin.locator('form input[name=title]').fill('Drip irrigation basics');
    await admin.locator('form [name=body]').fill('Drip irrigation saves water and improves yield.');
    await admin.locator('select[name=category]').selectOption('blog');
    await admin.locator('input[type=file]').setInputFiles(IMG);
    await admin.getByRole('button', { name: 'Submit' }).click();
    await toast(admin, /created successfully/i); await settle(admin);
    const a = await db.collection('articles').findOne({});
    expect(a && a.title === 'Drip irrigation basics' && a.images.length === 1, `saved: ${JSON.stringify(a)}`);
  });
  await step(admin, 'edit article: replace the image', async () => {
    await go(admin, '/articles');
    const before = (await db.collection('articles').findOne({})).images[0];
    await admin.locator('button.btn-warning').first().click();
    const m = admin.locator('.modal.show');
    await m.getByAltText('Chosen image').waitFor({ timeout: 4000 });
    await m.locator('input[type=file]').setInputFiles(PHOTO);
    await m.locator('img[src^="blob:"]').waitFor({ timeout: 15000 });
    await m.getByRole('button', { name: 'Save changes' }).click(); await settle(admin, 1500);
    const a = await db.collection('articles').findOne({});
    expect(a.images.length === 1 && a.images[0] !== before, `images=${a.images}`);
    expect(await db.collection('images').countDocuments({ _id: before.split('/').pop() }) === 0, 'old image kept');
  });
  const article = await db.collection('articles').findOne({});
  await step(anon, 'article listed publicly + detail page', async () => {
    await go(anon, '/articles'); await anon.getByText('Drip irrigation basics').first().waitFor({ timeout: 4000 });
    await go(anon, `/article/${article?._id}`); await anon.getByText('saves water').waitFor({ timeout: 4000 });
  });
  await step(admin, 'edit article title', async () => {
    await go(admin, '/articles');
    await admin.locator('button.btn-warning').first().click();
    await admin.locator('.modal input[name=title], form input[name=title]').last().fill('Drip irrigation guide');
    await admin.locator('.modal button[type=submit], form button[type=submit]').last().click(); await settle(admin, 1000);
    expect((await db.collection('articles').findOne({ _id: article._id })).title === 'Drip irrigation guide', 'title not updated');
  });
  await step(seller, 'normal user cannot open create-article page', async () => { await go(seller, '/article'); await settle(seller); expect(seller.url().endsWith('/forbidden'), seller.url()); });

  // ---------------------------------------------------------------- auctions
  area = 'Auctions & bidding';
  const today = new Date(); const ymd = d => d.toISOString().slice(0, 10);
  await step(seller, 'create auction via form', async () => {
    await go(seller, '/auction');
    await seller.locator('form input[name=title]').fill('Mango orchard 10 acres');
    await seller.locator('form [name=description]').fill('Alphonso orchard with drip');
    await seller.locator('form select[name=category]').selectOption('realEstate');
    await seller.locator('form input[name=startDate]').fill(ymd(new Date(today.getTime() - 86400e3)));
    await seller.locator('form input[name=endDate]').fill(ymd(new Date(today.getTime() + 3 * 86400e3)));
    await seller.locator('form input[name=startBid]').fill('100000');
    await seller.locator('form input[type=file]').setInputFiles([IMG, PHOTO]);
    await seller.getByText('2 of 5').waitFor({ timeout: 15000 });
    await seller.getByRole('button', { name: 'Submit' }).click();
    await toast(seller, /success/i);
  });
  const auction = await db.collection('auctions').findOne({});
  await step(null, 'auction saved unapproved', async () => expect(auction && auction.approved === false && auction.startBid === 100000 && auction.images.length === 2, JSON.stringify(auction)));
  await step(seller, 'my auctions shows it', async () => { await go(seller, '/my-auctions'); await seller.getByText('Mango orchard').first().waitFor({ timeout: 4000 }); });
  await step(admin, 'admin approves auction', async () => {
    await go(admin, '/all-auctions');
    await admin.getByRole('tab', { name: /Pending approval/ }).click();
    await admin.getByRole('button', { name: 'Approve', exact: true }).first().click(); await settle(admin, 800);
    expect((await db.collection('auctions').findOne({ _id: auction._id })).approved === true, 'not approved');
  });
  await step(buyer, 'active auctions list shows it + subscribe banner/modal', async () => {
    await go(buyer, '/auctions'); await buyer.getByText('Mango orchard').first().waitFor({ timeout: 4000 });
    // Unsubscribed users get a banner; its Subscribe button opens the modal.
    await buyer.locator('.auc-banner').getByRole('button', { name: 'Subscribe' }).click();
    await buyer.locator('.modal.show').waitFor({ timeout: 4000 });
    await buyer.locator('.modal.show').getByRole('button', { name: 'Maybe later' }).click();
  });
  await step(buyer, 'cancelled checkout -> failed page, status failed', async () => {
    fs.writeFileSync(STRIPE_CTRL, 'cancel');
    await go(buyer, `/auction/${auction._id}`);
    await buyer.getByRole('button', { name: 'Place a Bid' }).click();
    await buyer.locator('.modal.show').getByRole('button', { name: /subscribe|pay/i }).first().click();
    await buyer.waitForURL('**/failed', { timeout: 8000 }); await settle(buyer, 1000);
    const p = await db.collection('payments').find({}).sort({ _id: -1 }).limit(1).next();
    expect(p && p.paymentStatus === 'failed' && p.amount === 299, JSON.stringify(p));
  });
  await step(buyer, 'paid checkout -> success page, status success', async () => {
    fs.writeFileSync(STRIPE_CTRL, 'paid');
    await go(buyer, `/auction/${auction._id}`);
    await buyer.getByRole('button', { name: 'Place a Bid' }).click();
    await buyer.locator('.modal.show').getByRole('button', { name: /subscribe|pay/i }).first().click();
    await buyer.waitForURL('**/success', { timeout: 8000 }); await settle(buyer, 1000);
    const p = await db.collection('payments').findOne({ paymentStatus: 'success' });
    expect(p && String(p.user) === String((await db.collection('users').findOne({ email: users.buyer.email }))._id), 'no successful payment for buyer');
  });
  await step(buyer, 'bid below start bid shows error', async () => {
    await go(buyer, `/auction/${auction._id}`);
    await buyer.getByRole('button', { name: 'Place a Bid' }).click();
    await buyer.fill('input[placeholder="Enter bid amount"]', '5000'); await buyer.getByRole('button', { name: 'Submit Bid' }).click();
    await toast(buyer, /greater than/i);
  });
  await step(buyer, 'valid bid accepted', async () => {
    await buyer.fill('input[placeholder="Enter bid amount"]', '150000'); await buyer.getByRole('button', { name: 'Submit Bid' }).click();
    await toast(buyer, /placed bid/i);
    expect(await db.collection('bidders').countDocuments() === 1, 'bid not stored');
  });
  await step(buyer, 'view auction owner details (subscriber)', async () => {
    await go(buyer, `/auction/${auction._id}`);
    await buyer.getByRole('button', { name: 'View Owner Details' }).click();
    await buyer.getByText(users.seller.email).waitFor({ timeout: 4000 });
  });
  await step(seller, 'owner cannot edit auction once it has bids', async () => {
    await go(seller, '/my-auctions');
    await seller.getByRole('button', { name: 'Edit' }).first().click();
    await seller.locator('input[name=startBid]').fill('1');
    await seller.getByRole('button', { name: 'Save' }).click();
    await toast(seller, /already has bids/i);
    expect((await db.collection('auctions').findOne({ _id: auction._id })).startBid === 100000, 'startBid changed');
  });
  await db.collection('auctions').updateOne({ _id: auction._id }, { $set: { endDate: new Date(Date.now() - 60000) } });
  await step(admin, 'results page lists ended auction', async () => { await go(admin, '/results-calculation-auctions'); await admin.getByText('Mango orchard').first().waitFor({ timeout: 4000 }); });
  await step(admin, 'calculate results -> winner saved + emailed', async () => {
    await go(admin, `/auction-calculation/${auction._id}`);
    await admin.getByRole('button', { name: 'Calculate Results' }).click();
    await admin.waitForURL('**/all-auctions', { timeout: 6000 });
    const a = await db.collection('auctions').findOne({ _id: auction._id });
    expect(a.finalBid === 150000 && a.bidderName === users.buyer.name, JSON.stringify(a));
    const m = lastMail(users.buyer.email);
    expect(m && /won the auction/i.test(m.subject) && m.attachments[0]?.exists, `mail: ${JSON.stringify(m)}`);
  });
  await step(admin, 'finalized result shown on calculation page', async () => {
    await go(admin, `/auction-calculation/${auction._id}`);
    await admin.getByText(users.buyer.name).waitFor({ timeout: 4000 });
  });
  await step(buyer, 'navbar shows Completed Auctions when logged in', async () => {
    await go(buyer, '/');
    expect(await buyer.locator('a[href="/completed-auctions"]').count() === 1, 'link missing for users');
  });
  await step(buyer, 'completed auctions page shows result', async () => { await go(buyer, '/completed-auctions'); await buyer.getByText('Mango orchard').first().waitFor({ timeout: 4000 }); });

  // ---------------------------------------------------------------- account
  area = 'Account & passwords';
  await step(buyer, 'profile shows details + edit name', async () => {
    await go(buyer, '/profile'); await buyer.locator('main').getByText(users.buyer.email).first().waitFor({ timeout: 4000 });
    await buyer.getByRole('button', { name: 'Edit' }).click();
    await buyer.fill('#name', 'Bina B'); await buyer.getByRole('button', { name: 'Save' }).click(); await settle(buyer, 800);
    expect((await db.collection('users').findOne({ email: users.buyer.email })).name === 'Bina B', 'name not saved');
  });
  await step(buyer, 'change password while logged in', async () => {
    await go(buyer, '/reset-password');
    const inputs = buyer.locator('input[type=password]');
    await inputs.nth(0).fill(PW); await inputs.nth(1).fill('Changed1!pw');
    await buyer.getByRole('button', { name: 'Reset Password' }).click();
    await toast(buyer, /successfully reset/i);
  });
  await step(buyer, 'logout then login with changed password', async () => {
    await go(buyer, '/');
    await buyer.locator('#accountDropdown').click(); await buyer.getByRole('button', { name: 'Logout' }).click();
    await buyer.waitForURL('**/login');
    await login(buyer, users.buyer.email, 'Changed1!pw');
  });
  const fp = await newPage('visitor-forgot');
  await step(fp, 'forgot password: login link opens page', async () => {
    await go(fp, '/login'); await fp.getByRole('link', { name: 'Forgot password?' }).click();
    await fp.waitForURL('**/forgot-password');
  });
  await step(fp, 'forgot password: unknown email gets same message', async () => {
    await fp.fill('#email', 'nobody@e2e.test'); await fp.getByRole('button', { name: 'Send Code' }).click();
    await toast(fp, /if an account exists/i); await fp.locator('#otp').waitFor();
    await fp.getByRole('button', { name: 'Change email' }).click();
  });
  await step(fp, 'forgot password: wrong code rejected', async () => {
    await fp.fill('#email', users.seller.email); await fp.getByRole('button', { name: 'Send Code' }).click();
    await fp.locator('#otp').waitFor();
    await fp.fill('#otp', '000000'); await fp.getByRole('button', { name: 'Verify Code' }).click();
    await toast(fp, /invalid otp/i);
  });
  await step(fp, 'forgot password: code from email -> new password -> login', async () => {
    const m = lastMail(users.seller.email); const code = m?.text.match(/\b(\d{6})\b/)?.[1];
    expect(code, 'no OTP email captured');
    await fp.fill('#otp', code); await fp.getByRole('button', { name: 'Verify Code' }).click();
    await fp.locator('#newPassword').waitFor({ timeout: 4000 });
    await fp.fill('#newPassword', 'Reset1!pass'); await fp.fill('#confirmPassword', 'Mismatch1!');
    await fp.getByRole('button', { name: 'Reset Password' }).click();
    await fp.getByText('Passwords do not match').waitFor();
    await fp.fill('#confirmPassword', 'Reset1!pass'); await fp.getByRole('button', { name: 'Reset Password' }).click();
    await fp.waitForURL('**/login', { timeout: 6000 });
    await login(fp, users.seller.email, 'Reset1!pass');
  });

  // ---------------------------------------------------------------- tools
  area = 'Tools';
  await step(anon, 'form labels visible on light pages (no global white CSS)', async () => {
    await go(anon, '/area-converter');
    const color = await anon.locator('.form-label').first().evaluate(e => getComputedStyle(e).color);
    expect(color !== 'rgb(255, 255, 255)', 'label is white: ' + color);
    await go(anon, '/forbidden');
    const h = await anon.locator('.page-status h1').first().evaluate(e => getComputedStyle(e).color);
    expect(h !== 'rgb(255, 255, 255)', 'heading is white');
  });
  await step(anon, 'area converter converts acres to hectares', async () => {
    await go(anon, '/area-converter');
    // react-select dropdowns: open, type, Enter
    for (const [i, unit] of [[0, 'Acre'], [1, 'Hectare']]) {
      await anon.locator('div[class*="-control"]').nth(i).click();
      await anon.keyboard.type(unit); await anon.keyboard.press('Enter');
    }
    await anon.fill('input[placeholder="Enter value"]', '10');
    await anon.getByRole('button', { name: /convert/i }).click(); await settle(anon, 400);
    const body = await anon.locator('body').innerText();
    expect(/4\.04|4\.05/.test(body), 'expected ~4.047 hectares in result');
  });
  await step(anon, 'rent receipt shows what is missing or wrong', async () => {
    await go(anon, '/rent-receipt');
    await anon.getByRole('button', { name: 'Download receipt' }).click();
    expect(await anon.locator('.invalid-feedback').count() === 8, `${await anon.locator('.invalid-feedback').count()} errors`);
    expect(await anon.evaluate(() => document.activeElement.name) === 'ownerName', 'first error not focused');
    await anon.fill('[name=tenantName]', 'రవి');
    await anon.getByText('Please use English letters').waitFor({ timeout: 2000 });
  });
  await step(anon, 'rent receipt downloads a one-page PDF and keeps the form', async () => {
    for (const [n, v] of [['tenantName', 'Ravi Teja'], ['ownerName', 'Lata'], ['rentAmount', '1,25,000'], ['rentedAddress', 'Plot 4, Hyderabad'], ['ownerAddress', 'Plot 9, Hyderabad'], ['startDate', '2026-11-01'], ['endDate', '2026-11-30']]) await anon.fill(`[name=${n}]`, v);
    await anon.selectOption('[name=paymentMode]', 'cash');
    const preview = await anon.locator('.tl-preview').innerText();
    for (const text of ['₹1,25,000', 'Rupees One Lakh Twenty-Five Thousand Only', '1 Nov 2026 – 30 Nov 2026', 'in cash', 'Revenue stamp']) expect(preview.includes(text), `preview has no "${text}"`);
    const [file] = await Promise.all([anon.waitForEvent('download', { timeout: 20000 }), anon.getByRole('button', { name: 'Download receipt' }).click()]);
    expect(await file.failure() === null, `download failed: ${await file.failure()}`);
    expect(file.suggestedFilename() === 'Rent-Receipt-Ravi-Teja-Nov-2026.pdf', file.suggestedFilename());
    const bytes = fs.readFileSync(await file.path(), 'latin1');
    expect(bytes.startsWith('%PDF-') && (bytes.match(/\/Type \/Page\b/g) || []).length === 1, 'not a one-page PDF');
    expect(await anon.inputValue('[name=tenantName]') === 'Ravi Teja', 'form was emptied');
  });

  // ---------------------------------------------------------------- cleanup actions
  area = 'Delete actions';
  await step(admin, 'delete article', async () => {
    await go(admin, '/articles');
    await admin.getByRole('button', { name: 'Delete', exact: true }).first().click();
    await admin.locator('.modal.show').getByRole('button', { name: 'Delete article' }).click(); await settle(admin, 800);
    expect(await db.collection('articles').countDocuments() === 0, 'article not deleted');
    expect(await db.collection('images').countDocuments({ _id: article.images[0].split('/').pop() }) === 0, 'article image not removed');
  });
  await step(seller, 'delete own property', async () => {
    await go(seller, '/my-properties');
    await seller.getByRole('button', { name: 'Delete', exact: true }).first().click();
    await seller.locator('.modal.show').getByRole('button', { name: 'Delete property' }).click(); await settle(seller, 800);
    expect(await db.collection('posts').countDocuments() === 0, 'property not deleted');
  });
  await step(seller, 'delete own auction (removes its bids)', async () => {
    await go(seller, '/my-auctions');
    await seller.getByRole('button', { name: 'Delete', exact: true }).first().click();
    await seller.locator('.modal.show').getByRole('button', { name: 'Delete auction' }).click(); await settle(seller, 800);
    expect(await db.collection('auctions').countDocuments() === 0 && await db.collection('bidders').countDocuments() === 0, 'auction/bids not deleted');
  });
  await step(admin, 'admin removes a user', async () => {
    await go(admin, '/list-users');
    await admin.locator('.user-row', { hasText: users.mod.email }).getByRole('button', { name: 'Remove' }).click();
    await admin.locator('.modal.show').getByRole('button', { name: 'Remove user' }).click(); await settle(admin, 800);
    expect(!(await db.collection('users').findOne({ email: users.mod.email })), 'user not removed');
  });
  await step(admin, 'admin logout', async () => {
    await go(admin, '/'); await admin.locator('#accountDropdown').click(); await admin.getByRole('button', { name: 'Logout' }).click(); await admin.waitForURL('**/login');
  });
} catch (e) {
  results.push({ area, name: 'test harness', ok: false, detail: e.stack });
} finally {
  await browser.close();
  const blog = backend.getLog();
  procs.forEach(p => p.kill());
  await mongoose.disconnect(); await mongo.stop();

  let cur = '';
  for (const r of results) {
    if (r.area !== cur) { cur = r.area; console.log(`\n## ${cur}`); }
    console.log(`${r.ok ? '  ok  ' : '  FAIL'} ${r.name}${r.ok ? '' : `\n         -> ${r.detail}`}`);
  }
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  // de-duplicate issues
  const seen = new Map();
  for (const i of issues) { const k = `${i.area}|${i.kind}|${i.detail}`; seen.set(k, { ...i, n: (seen.get(k)?.n || 0) + 1 }); }
  console.log(`\n## Console / network issues (${seen.size} distinct)`);
  for (const i of seen.values()) console.log(`  [${i.area} / ${i.who}] ${i.kind}: ${i.detail}${i.n > 1 ? ` (x${i.n})` : ''}`);
  const errs = blog.split('\n').filter(l => /error|Error/.test(l)).slice(0, 15);
  if (errs.length) console.log('\n## Backend log errors\n' + errs.join('\n'));
  process.exit(failed ? 1 : 0);
}
