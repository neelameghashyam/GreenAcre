import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Dev mode (user switcher + mail outbox) test. Unlike e2e.test.mjs it runs the
// real `npm start` dev server, because production builds leave the switcher out.
// Also checks the safety locks: NODE_ENV=production and non-localhost requests.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e', '.output', 'dev-mode');
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const check = (n, c, x = '') => { if (c) { pass++; console.log('  ok  ', n); } else { fail++; console.log('  FAIL', n, x); } };
const wait = (ms) => new Promise(r => setTimeout(r, ms));

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('devtest');
const procs = [];
const startBackend = (port, extra) => {
  const p = spawn(process.execPath, ['index.js'], { cwd: ROOT + '/Backend',
    env: { ...process.env, DB_URL: uri, JWT_SECRET: 'dev-secret', PORT: String(port), CLIENT_URL: 'http://localhost:3098', EMAIL_USER: 'noreply@test', EMAIL_APP_PASS: 'x', ...extra } });
  let log = ''; p.stdout.on('data', d => log += d); p.stderr.on('data', d => log += d); procs.push(p);
  return { p, log: () => log };
};
const be = startBackend(2098, { DEV_MODE: 'true', NODE_ENV: 'development' });
const prod = startBackend(2097, { DEV_MODE: 'true', NODE_ENV: 'production' });
const web = spawn('npx', ['react-scripts', 'start'], { cwd: ROOT + '/FrontEnd/my-app', shell: true,
  env: { ...process.env, PORT: '3098', BROWSER: 'none', REACT_APP_API_URL: 'http://localhost:2098', REACT_APP_DEV_MODE: 'true', CI: 'true' } });
let wlog = ''; web.stdout.on('data', d => wlog += d); web.stderr.on('data', d => wlog += d);

try {
  for (let i = 0; i < 300 && !(be.log().includes('Server is running') && prod.log().includes('Server is running')); i++) await wait(100);
  check('backend warns loudly in dev mode', be.log().includes('DEV MODE ON'));
  check('NODE_ENV=production ignores DEV_MODE', !prod.log().includes('DEV MODE ON'));
  let r = await fetch('http://localhost:2097/api/dev/users');
  check('production: /api/dev -> 404', r.status === 404);
  r = await fetch('http://localhost:2098/api/dev/users');
  check('dev: /api/dev/users from localhost -> 200', r.status === 200);
  const lan = Object.values(os.networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal);
  if (lan) {
    r = await fetch(`http://${lan.address}:2098/api/dev/users`);
    check(`dev: request via LAN address ${lan.address} -> 403`, r.status === 403);
  }
  r = await fetch('http://localhost:2098/api/dev/login/123', { method: 'POST' });
  check('bad id -> 400', r.status === 400);

  for (let i = 0; i < 1800 && !/Compiled|webpack compiled|Failed to compile/.test(wlog); i++) await wait(100);
  check('dev server compiled', /Compiled successfully|webpack compiled successfully|Compiled with warnings/.test(wlog), wlog.slice(-1500));

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_ABORTED|404/.test(m.text())) errors.push(m.text()); });
  await page.goto('http://localhost:3098/');
  const tab = page.locator('.dev-tab');
  await tab.waitFor();
  check('DEV tab visible', await tab.isVisible());
  await tab.click();
  await page.waitForSelector('.dev-panel.open');
  await page.getByRole('button', { name: /Create demo accounts/ }).click();
  await page.waitForSelector('.dev-user-row:has-text("demo.moderator@greenacre.test")');
  check('demo accounts created and listed', await page.locator('.dev-user-row').count() === 4);
  await page.screenshot({ path: OUT + '/1-panel-all.png' });

  await page.fill('.dev-search', 'moder');
  await page.waitForFunction(() => document.querySelectorAll('.dev-user-row').length === 1);
  check('search filters to the moderator', (await page.locator('.dev-section-title').innerText()).includes('RESULTS (1)') || (await page.locator('.dev-section-title').innerText()).toLowerCase().includes('results (1)'));
  await Promise.all([page.waitForNavigation(), page.locator('.dev-user-row').first().click()]);
  await page.getByRole('link', { name: 'Moderator Dashboard' }).waitFor();
  check('switched to moderator (navbar shows Moderator Dashboard)', true);
  check('switch toast shown', await page.getByText('Now logged in as demo.moderator@greenacre.test').isVisible());

  await page.goto('http://localhost:3098/moderator-dashboard');
  await page.locator('.dev-tab').waitFor();
  await page.keyboard.press('Control+Shift+U');
  await page.waitForSelector('.dev-panel.open');
  check('Ctrl+Shift+U opens panel', true);
  check('whoami shows moderator', (await page.locator('.dev-whoami').innerText()).includes('demo.moderator@greenacre.test'));
  check('recent list shows moderator as current', await page.locator('.dev-user-row.is-current:has-text("demo.moderator")').count() === 1);
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/2-panel-recent.png' });
  await page.getByRole('button', { name: /^Admin/ }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.dev-user-row')].length === 1 && document.querySelector('.dev-user-row').innerText.includes('demo.admin'));
  await Promise.all([page.waitForNavigation(), page.locator('.dev-user-row').first().click()]);
  await page.waitForURL('**/forbidden');
  check('admin on moderator-only page -> forbidden (role really changed)', true);
  await page.getByRole('link', { name: 'Admin Dashboard' }).waitFor();
  check('admin navbar shown', true);

  await page.locator('.dev-tab').waitFor();
  await page.keyboard.press('Control+Shift+U');
  await page.getByRole('button', { name: 'Show all 4 users' }).click();
  await Promise.all([page.waitForNavigation(), page.locator('.dev-user-row:has-text("demo.user@")').click()]);
  const me = await page.evaluate(async () => (await fetch('http://localhost:2098/api/user/account', { headers: { Authorization: localStorage.getItem('token') } })).json());
  check('API sees the switched user', me.email === 'demo.user@greenacre.test' && me.role === 'user', JSON.stringify(me));

  // Email tab: forgot password mail lands in the outbox
  await fetch('http://localhost:2098/api/user/forget-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo.user@greenacre.test' }) });
  await page.keyboard.press('Control+Shift+U');
  await page.locator('.dev-tabs').getByRole('button', { name: 'Email' }).click();
  await page.waitForSelector('.dev-mail');
  check('OTP email in outbox', (await page.locator('.dev-mail').first().innerText()).includes('demo.user@greenacre.test'));
  await page.locator('.dev-mail .dev-user-row').first().click();
  await page.waitForSelector('.dev-mail-body');
  await page.screenshot({ path: OUT + '/3-email.png' });
  const body = await page.locator('.dev-mail-body').innerText().catch(() => '');
  const frameText = await page.frameLocator('.dev-mail-body iframe').locator('body').innerText().catch(() => '');
  check('mail body shows OTP', /\d{6}/.test(body + frameText), body + frameText);

  // logout from panel
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Shift+U');
  await page.locator('.dev-whoami button').click();
  await page.waitForURL('**/login');
  check('log out from panel', await page.evaluate(() => !localStorage.getItem('token')));

  // mobile
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await m.goto('http://localhost:3098/');
  await m.locator('.dev-tab').click();
  await m.waitForSelector('.dev-panel.open .dev-user-row');
  await m.waitForTimeout(300);
  await m.screenshot({ path: OUT + '/4-mobile.png' });
  check('mobile panel fits screen', await m.evaluate(() => document.querySelector('.dev-panel').getBoundingClientRect().width <= 390));
  check('no page errors', errors.length === 0, errors.join('\n'));
  await browser.close();
} catch (e) { fail++; console.error('CRASH', e); }
finally {
  procs.forEach(p => p.kill());
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(web.pid), '/T', '/F']); else web.kill();
  await mongo.stop();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) console.log(be.log().slice(-2000));
  setTimeout(() => process.exit(fail ? 1 : 0), 1500);
}
