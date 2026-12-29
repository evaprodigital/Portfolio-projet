import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
export async function open({ width = 1440, height = 860, dir = 'dist-test', ...ctx } = {}) {
  const srv = createServer(async (q, r) => { try { const p = join(dir, q.url === '/' ? 'index.html' : q.url.split('?')[0]); const b = await readFile(p); r.setHeader('content-type', types[extname(p)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, reducedMotion: 'reduce', ...ctx });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push(m.text()); });
  const url = `http://127.0.0.1:${srv.address().port}/`;
  await page.goto(url); await page.waitForFunction(() => window.lab?.stage.current, null, { timeout: 60000 }); await page.waitForTimeout(1500);
  return { page, errors, url, close: async () => { await browser.close(); srv.close(); } };
}
