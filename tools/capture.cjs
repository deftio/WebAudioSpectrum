/* Regenerates the README and social images: img/screenshot.png, img/og.png
 * and img/demo.gif. Needs Playwright and ffmpeg (neither is a dependency of
 * the page):
 *
 *   python3 -m http.server 8000 &
 *   node tools/capture.cjs [http://localhost:8000/]
 */
'use strict';
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const URL_ = process.argv[2] || 'http://localhost:8000/';
const ROOT = path.join(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'was-cap-'));

const SETTINGS = { source: 'tone', toneType: 'sweep', toneDb: -6, scale: 'log', window: 'hann', fft: 4096, avg: 'low',
  range: 100, cmap: 'magma', style: 'line', hold: true, scope: true, scopeSpan: 10 };

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1180 }, deviceScaleFactor: 2 });
  await page.addInitScript((s) => { localStorage.setItem('was-settings', JSON.stringify(s)); }, SETTINGS);
  await page.goto(URL_);
  await page.click('#was_run');

  // GIF: the plots during a sweep.
  await page.waitForTimeout(1500);
  const plots = await page.$('#was_plots');
  const box = await plots.boundingBox();
  for (let i = 0; i < 48; i++) {
    await page.screenshot({ path: path.join(TMP, `f${String(i).padStart(3, '0')}.png`), clip: box, scale: 'css' });
    await page.waitForTimeout(70);
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '10', '-i', path.join(TMP, 'f%03d.png'),
    '-vf', 'scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
    path.join(ROOT, 'img/demo.gif')]);

  // Screenshot: sweep history, then a sawtooth's harmonics.
  await page.click('#was_tone_sawtooth');
  await page.mouse.move(box.x + box.width * 0.33, box.y + box.height * 0.45);
  await page.waitForTimeout(1400);
  await page.mouse.move(box.x + box.width * 0.333, box.y + box.height * 0.42);
  await page.waitForTimeout(120);
  const panel = await page.$('.was_panel');
  await panel.screenshot({ path: path.join(ROOT, 'img/screenshot.png') });

  // Social card, 1200x630.
  const shot = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'img/screenshot.png')).toString('base64');
  const logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'img/logo.svg')).toString('base64');
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await og.setContent(`<!DOCTYPE html><html><body style="margin:0;width:1200px;height:630px;overflow:hidden;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
    background:linear-gradient(115deg,#07040f 0%,#2a0c4e 38%,#6a1d78 64%,#c33a62 88%,#f2754f 100%);color:#fff;position:relative">
    <div style="position:absolute;left:56px;top:64px;width:420px">
      <img src="${logo}" width="84" height="84">
      <div style="font-size:46px;font-weight:800;letter-spacing:-.02em;margin:18px 0 10px">WebAudioSpectrum</div>
      <div style="font-size:25px;line-height:1.35;color:rgba(255,255,255,.88)">Real-time spectrum analyzer, spectrogram and oscilloscope in your browser.</div>
      <div style="font-size:18px;margin-top:26px;color:rgba(255,255,255,.7)">Microphone · test signals · audio files<br>Open source · nothing uploaded</div>
    </div>
    <img src="${shot}" style="position:absolute;left:520px;top:40px;width:900px;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.15)">
  </body></html>`);
  await og.waitForTimeout(200);
  await og.screenshot({ path: path.join(ROOT, 'img/og.png') });
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('wrote img/screenshot.png, img/og.png, img/demo.gif');
})();
