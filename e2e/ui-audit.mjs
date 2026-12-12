// UI audit: loads every page as visitor / user / moderator / admin at desktop
// and mobile widths, and reports layout problems:
//   - horizontal overflow (page wider than the viewport)
//   - broken images
//   - text with too little contrast against its background (e.g. white on white)
//   - console errors / uncaught page errors
// Full-page screenshots go to .output/ui/<viewport>/ for visual review.
// Run: npm run build-app (after frontend changes), then npm run ui-audit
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
const SHOTS = path.join(OUT, 'ui');
const API = 'http://localhost:2099';
const WEB = 'http://localhost:3099';
const { default: mongoose } = await import(pathToFileURL(path.join(BACKEND, 'node_modules/mongoose/index.js')).href);

if (!fs.existsSync(path.join(BUILD, 'index.html'))) {
  console.error('No frontend build found: run "npm run build-app" first.');
  process.exit(1);
}
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const MAIL = path.join(OUT, 'ui-mails.jsonl'); fs.writeFileSync(MAIL, '');
const CTRL = path.join(OUT, 'ui-stripe.txt'); fs.writeFileSync(CTRL, 'paid');
// Real photos from the app, so cards look like production
const photo = (name) => path.resolve(HERE, '../FrontEnd/my-app/src/bgImgs', name);
const FIELD = photo('paddy-banana.jpg');

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('greenacre-ui');
const procs = [];
const start = (args, opts, ready) => new Promise((resolve) => {
  const p = spawn(process.execPath, args, opts); procs.push(p);
  let log = ''; p.stdout.on('data', d => { log += d; if (log.includes(ready)) resolve(p); });
});
await start(['--import', pathToFileURL(path.join(HERE, 'fakes/preload.mjs')).href, 'index.js'], {
  cwd: BACKEND,
  env: { ...process.env, DB_URL: uri, JWT_SECRET: 'ui-secret', PORT: '2099', CLIENT_URL: WEB, DEV_MODE: 'false', FAKE_MAIL_FILE: MAIL, FAKE_STRIPE_CONTROL: CTRL },
}, 'Server is running');
await start([path.join(HERE, 'spa.mjs'), BUILD, '3099'], {}, 'spa on');
await mongoose.connect(uri);
const db = mongoose.connection.db;

// ---------------------------------------------------------------- seed data
const api = async (method, p, { token, json, form } = {}) => {
  const headers = token ? { Authorization: token } : {};
  if (json) headers['Content-Type'] = 'application/json';
  const r = await fetch(API + p, { method, headers, body: json ? JSON.stringify(json) : form });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${method} ${p} -> ${r.status} ${JSON.stringify(data)}`);
  return data;
};
const PW = 'Passw0rd!x';
const people = {
  admin: { name: 'Asha Admin', email: 'admin@ui.test', phone: 9000000001 },
  moderator: { name: 'Mohan Mod', email: 'mod@ui.test', phone: 9000000002 },
  user: { name: 'Sanjay Seller', email: 'user@ui.test', phone: 9000000003 },
  buyer: { name: 'Bina Buyer', email: 'buyer@ui.test', phone: 9000000004 },
};
for (const p of Object.values(people)) p.id = (await api('POST', '/api/user/register', { json: { ...p, password: PW } }))._id;
const tokenOf = async (who) => (await api('POST', '/api/user/login', { json: { email: people[who].email, password: PW } })).token;
let tokens = { admin: await tokenOf('admin') };
await api('PUT', `/api/user/role/${people.moderator.id}`, { token: tokens.admin, json: { role: 'moderator' } });
tokens = { ...tokens, moderator: await tokenOf('moderator'), user: await tokenOf('user'), buyer: await tokenOf('buyer') };

const withImage = (fields, ...imgs) => {
  const f = new FormData();
  Object.entries(fields).forEach(([k, v]) => f.append(k, v));
  for (const img of imgs.length ? imgs : [FIELD]) f.append('images', new Blob([fs.readFileSync(img)], { type: 'image/jpeg' }), 'photo.jpg');
  return f;
};
const props = [];
for (const [i, [state, city, type, purpose, img]] of [
  ['Telangana', 'Medak', 'Farm Land', 'sale', 'paddy-banana.jpg'],
  ['Karnataka', 'Mysuru', 'Dairy Farm', 'lease', 'dairy-cows.jpg'],
  ['Kerala', 'Thrissur', 'Poultry Farm', 'rent', 'poultry farm.jpeg'],
  ['Punjab', 'Ludhiana', 'Farm Land', 'sale', 'Cheap Land.jpeg'],
  ['Tamil Nadu', 'Coimbatore', 'Agri Industrial', 'sale', 'Adv Agri.jpeg'],
  ['Maharashtra', 'Pune', 'Farm Land', 'sale', 'rebg.jpeg'],
].entries()) {
  props.push(await api('POST', '/api/property/post-property', { token: tokens.user, form: withImage({
    type: purpose, propertyType: type, mapLocation: '17.38,78.48', description: `Well kept ${type.toLowerCase()} with water source and road access, plot ${i + 1}`,
    state, city, pincode: '500001', address: `Survey ${10 + i}, ${city} village road`, area: String(5 + i), unitMeasurement: 'acres', ownerShip: 'owned', price: String(1500000 + i * 2350000),
  // the first listing has several photos, so its gallery and card count show up
  }, photo(img), ...(i === 0 ? ['rice-transplanting.jpg', 'coconut-grove.jpg', 'rebg.jpeg'].map(photo) : [])) }));
}
for (const p of props.slice(0, 5)) await api('PUT', `/api/property/approve/${p._id}`, { token: tokens.admin });

const day = 86400e3; const now = Date.now();
const live = await api('POST', '/api/auction/create', { token: tokens.user, form: withImage({ title: 'Mango orchard 10 acres', description: 'Alphonso orchard with drip irrigation and borewell', category: 'realEstate', startDate: new Date(now - day).toISOString(), endDate: new Date(now + 3 * day).toISOString(), startBid: '100000' }, FIELD, photo('coconut-grove.jpg')) });
const ended = await api('POST', '/api/auction/create', { token: tokens.user, form: withImage({ title: 'Tractor 45 HP', description: 'Well maintained tractor, 1200 hours', category: 'farmMachinery', startDate: new Date(now - 5 * day).toISOString(), endDate: new Date(now + day).toISOString(), startBid: '300000' }, photo('LoginBg.jpg')) });
const pending = await api('POST', '/api/auction/create', { token: tokens.user, form: withImage({ title: 'Dairy cattle lot', description: '12 HF cows, vaccinated', category: 'livestock', startDate: new Date(now).toISOString(), endDate: new Date(now + 7 * day).toISOString(), startBid: '50000' }, photo('dairy-cows.jpg')) });
const upcoming = await api('POST', '/api/auction/create', { token: tokens.user, form: withImage({ title: 'Paddy land, 4 acres near canal', description: 'Two-crop wetland with canal water and tar road frontage', category: 'realEstate', startDate: new Date(now + 2 * day).toISOString(), endDate: new Date(now + 9 * day).toISOString(), startBid: '2400000' }, photo('rebg.jpeg')) });
for (const a of [live, ended, upcoming]) await api('PUT', `/api/auction/approve/${a._id}`, { token: tokens.admin });
await db.collection('payments').insertOne({ user: new mongoose.Types.ObjectId(people.buyer.id), amount: 299, paymentType: 'card', paymentStatus: 'success', transactionId: 'cs_seed', createdAt: new Date() });
await api('POST', '/api/bidder/create', { token: tokens.buyer, json: { auction: live._id, bid: 120000 } });
await api('POST', '/api/bidder/create', { token: tokens.buyer, json: { auction: ended._id, bid: 320000 } });
await db.collection('auctions').updateOne({ _id: new mongoose.Types.ObjectId(ended._id) }, { $set: { endDate: new Date(now - 60000) } });
await api('PUT', `/api/auction/final-bid/${ended._id}`, { token: tokens.admin });
const art = await api('POST', '/api/article/create', { token: tokens.admin, form: withImage({ title: 'Drip irrigation basics', body: 'Drip irrigation delivers water directly to the roots, saving up to 60% water compared with flood irrigation. '.repeat(4), category: 'blog' }, photo('tractor-red-soil.jpg')) });
for (const [title, category, img] of [['What to check before buying farm land', 'news', 'Cheap Land.jpeg'], ['Choosing a site for a dairy unit', 'research', 'dairy-cows.jpg']]) {
  await api('POST', '/api/article/create', { token: tokens.admin, form: withImage({ title, category, body: 'Check the title deed, the survey number and the water source before you pay an advance. '.repeat(5) }, photo(img)) });
}

// ---------------------------------------------------------------- pages per role
const publicPages = ['/', '/home', '/auctions', '/articles', `/article/${art._id}`, '/area-converter', '/rent-receipt', '/about', '/faq', '/terms', '/login', '/register', '/forgot-password', '/forbidden'];
const userPages = ['/profile', '/property', '/auction', '/my-properties', '/my-auctions', '/completed-auctions', '/reset-password', `/property/${props[0]._id}`, `/auction/${live._id}`];
const staffPages = ['/all-properties', '/all-auctions', '/list-users', '/article', '/results-calculation-auctions', `/auction-calculation/${ended._id}`];
const plan = [
  ['visitor', null, publicPages],
  ['user', tokens.buyer, ['/', '/home', '/auctions', ...userPages]],
  ['moderator', tokens.moderator, ['/moderator-dashboard', ...staffPages]],
  ['admin', tokens.admin, ['/admin-dashboard', ...staffPages]],
];
const viewports = {
  wide: { width: 1440, height: 900 },
  desktop: { width: 1366, height: 768 },
  tablet: { width: 768, height: 1024, isMobile: true, hasTouch: true },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true },
  compact: { width: 360, height: 780, isMobile: true, hasTouch: true },
  small: { width: 320, height: 640, isMobile: true, hasTouch: true },
};
const only = process.env.UI_VIEWPORTS ? process.env.UI_VIEWPORTS.split(',') : null;
for (const k of Object.keys(viewports)) if (only && !only.includes(k)) delete viewports[k];

// In-page checks. Returns a list of problem strings.
const inspect = () => {
  const problems = [];
  const vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 1) {
    // find the widest offenders
    const wide = [...document.querySelectorAll('body *')]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > vw + 1 && getComputedStyle(e).position !== 'fixed'; })
      .filter(e => !e.parentElement || e.parentElement.getBoundingClientRect().right <= vw + 1)
      .slice(0, 3)
      .map(e => `<${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}> right=${Math.round(e.getBoundingClientRect().right)}`);
    problems.push(`horizontal overflow: page ${document.documentElement.scrollWidth}px > viewport ${vw}px ${wide.join(', ')}`);
  }
  // content running past <body> sits on the html background (the old grey band)
  const bodyH = document.body.getBoundingClientRect().height, docH = document.documentElement.scrollHeight;
  if (docH > bodyH + 2) problems.push(`content extends ${Math.round(docH - bodyH)}px beyond <body> background`);
  // leaked placeholder values
  const leaked = (document.body.innerText.match(/\b(undefined|NaN|null|\[object Object\])\b/g) || []);
  if (leaked.length) problems.push(`visible text contains: ${[...new Set(leaked)].join(', ')}`);
  for (const img of document.images) {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) problems.push(`broken image: ${img.getAttribute('src').slice(0, 80)}`);
  }
  // exactly one visible h1 per page
  const h1s = [...document.querySelectorAll('h1')].filter(h => { const r = h.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(h).visibility !== 'hidden'; });
  if (h1s.length !== 1) problems.push(`expected 1 visible h1, found ${h1s.length}`);
  // contrast (WCAG AA): text color vs first opaque ancestor background
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const rgba = s => (s.match(/[\d.]+/g) || []).map(Number);
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; // over an image: can't judge
      const c = rgba(cs.backgroundColor);
      if (c.length >= 3 && (c[3] === undefined || c[3] > 0.5)) return c;
    }
    return [255, 255, 255];
  };
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode; const el = t.parentElement;
    if (!el || !t.textContent.trim() || seen.has(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0 || r.height === 0 || +cs.opacity < 0.2) continue;
    if (el.closest('.dropdown-menu:not(.show), .modal:not(.show), option, select, :disabled, [aria-disabled=true], .leaflet-container, .ga-visually-hidden')) continue;
    const bg = bgOf(el); if (!bg) continue;
    const fg = rgba(cs.color);
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    if (ratio < need) problems.push(`low-contrast text (${ratio.toFixed(2)}:1 < ${need}, ${cs.color} on rgb(${bg.slice(0, 3).join(',')})): "${t.textContent.trim().slice(0, 40)}"`);
  }
  return problems;
};

const browser = await chromium.launch();
const report = [];
for (const [vpName, vp] of Object.entries(viewports)) {
  fs.mkdirSync(path.join(SHOTS, vpName), { recursive: true });
  for (const [role, token, pages] of plan) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
    if (token) await ctx.addInitScript(t => localStorage.setItem('token', t), token);
    const page = await ctx.newPage();
    let pageErrors = [];
    page.on('pageerror', e => pageErrors.push(`page error: ${e.message.slice(0, 120)}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push(`console: ${m.text().slice(0, 120)}`); });
    page.on('response', r => { if (r.url().startsWith(API) && r.status() >= 400) pageErrors.push(`HTTP ${r.status()} ${r.request().method()} ${r.url().replace(API, '')}`); });
    for (const p of pages) {
      pageErrors = [];
      await page.goto(WEB + p, { waitUntil: 'networkidle' }).catch(e => pageErrors.push('navigation: ' + e.message.slice(0, 80)));
      // Scroll through once so lazy images load before the checks and the screenshot
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 40)); } window.scrollTo({ top: 0, behavior: 'instant' }); await Promise.race([Promise.all([...document.images].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 4000))]); }).catch(() => {});
      await page.waitForTimeout(700);
      // Close the subscription modal if it covers the page, so the page itself is audited
      const problems = [...await page.evaluate(inspect), ...pageErrors];
      const name = `${role}${p.replace(/\//g, '_').replace(/_[0-9a-f]{24}/, '_id') || '_root'}`;
      await page.screenshot({ path: path.join(SHOTS, vpName, `${name}.png`), fullPage: true });
      report.push({ vp: vpName, role, page: p.replace(/[0-9a-f]{24}/, ':id'), problems: [...new Set(problems)] });
    }
    await ctx.close();
  }
}
await browser.close();
procs.forEach(p => p.kill());
await mongoose.disconnect(); await mongo.stop();

let bad = 0;
for (const vp of Object.keys(viewports)) {
  console.log(`\n## ${vp}`);
  for (const r of report.filter(x => x.vp === vp)) {
    if (r.problems.length) bad++;
    console.log(`${r.problems.length ? '  ISSUE' : '  ok   '} [${r.role}] ${r.page}`);
    r.problems.slice(0, 6).forEach(pr => console.log(`           - ${pr}`));
    if (r.problems.length > 6) console.log(`           - ... ${r.problems.length - 6} more`);
  }
}
console.log(`\n${report.length - bad} clean, ${bad} with issues (${report.length} page views). Screenshots: ${SHOTS}`);
process.exit(bad ? 1 : 0);
