/* Browser smoke test and screenshots for WebAudioSpectrum.
 *
 * Needs Playwright (not a dependency of this repo; nothing here is installed
 * by default):  npm i -g playwright && npx playwright install chromium
 *
 *   python3 -m http.server 8000 &
 *   node tools/smoke.cjs [http://localhost:8000/] [outdir]
 *
 * Starts each source (fake microphone, every test signal), checks for
 * console errors and drawn pixels, and writes screenshots to outdir.
 */
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL_ = process.argv[2] || 'http://localhost:8000/';
const OUT = process.argv[3] || path.join(require('os').tmpdir(), 'was-smoke');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto(URL_);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, '0-idle.png') });

  // Count non-background pixels inside a canvas.
  const ink = (id) => page.evaluate((id) => {
    const c = document.getElementById(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 16) if (d[i] + d[i + 1] + d[i + 2] > 120) n++;
    return n;
  }, id);
  const text = (id) => page.evaluate((id) => document.getElementById(id).textContent, id);

  await page.click('text=Play a test signal');
  await page.waitForTimeout(1200);
  console.log('tone sine peak:', await text('was_ro_peak'), await text('was_ro_peak2'), await text('was_ro_note'), await text('was_ro_rms'));
  console.log('ink spec/gram/scope:', await ink('was_cv_spec'), await ink('was_cv_gram'), await ink('was_cv_scope'));
  await page.screenshot({ path: path.join(OUT, '1-sine.png') });

  for (const t of ['Square', 'Sweep', 'Pink']) {
    await page.click('#was_tone_' + t.toLowerCase());
    await page.waitForTimeout(t === 'Sweep' ? 5000 : 1500);
    console.log(t, await text('was_ro_peak'), await text('was_ro_peak2'));
    await page.screenshot({ path: path.join(OUT, '2-' + t.toLowerCase() + '.png') });
  }
  await page.click('#was_style_bands');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, '3-bands.png') });
  await page.click('#was_style_line');

  await page.click('#was_src_mic');
  await page.waitForTimeout(2000);
  console.log('mic status:', await text('was_status'), '| peak', await text('was_ro_peak'));
  await page.mouse.move(700, 760);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '4-mic.png') });

  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('l');
  await page.keyboard.press('c');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '5-frozen-lin.png') });
  await page.click('#was_run');
  await page.waitForTimeout(200);
  console.log('after stop:', await text('was_status'));

  console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
  process.exitCode = errors.some((e) => e.startsWith('pageerror') || e.startsWith('error')) ? 1 : 0;
})();
