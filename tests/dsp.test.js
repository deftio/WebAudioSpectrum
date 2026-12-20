'use strict';
// Unit tests for js/dsp.js and js/colormaps.js. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const dsp = require('../js/dsp.js');
const cmaps = require('../js/colormaps.js');

const FS = 48000;

function sine(N, f, amp, fs) {
  const t = new Float32Array(N);
  for (let i = 0; i < N; i++) t[i] = amp * Math.sin((2 * Math.PI * f * i) / (fs || FS));
  return t;
}

test('FFT matches a direct DFT', () => {
  const N = 64, fft = new dsp.FFT(N);
  const x = Array.from({ length: N }, (_, i) => Math.sin(i * 0.7) + 0.3 * Math.cos(i * 2.1) + (i % 5) * 0.01);
  const re = Float64Array.from(x), im = new Float64Array(N);
  fft.transform(re, im);
  for (let k = 0; k < N; k++) {
    let r = 0, m = 0;
    for (let n = 0; n < N; n++) { r += x[n] * Math.cos((2 * Math.PI * k * n) / N); m -= x[n] * Math.sin((2 * Math.PI * k * n) / N); }
    assert.ok(Math.abs(re[k] - r) < 1e-9 && Math.abs(im[k] - m) < 1e-9, 'bin ' + k);
  }
});

test('FFT rejects sizes that are not powers of two', () => {
  assert.throws(() => new dsp.FFT(1000));
});

test('window ENBW matches the textbook values', () => {
  const expect = { rect: 1, hann: 1.5, hamming: 1.363, blackman: 1.727, blackmanharris: 2.004, flattop: 3.77 };
  for (const [w, e] of Object.entries(expect)) {
    assert.ok(Math.abs(dsp.makeWindow(w, 4096).enbw - e) < 0.005, w);
  }
});

test('a bin-centred sine reads its level in dBFS with every window', () => {
  const N = 4096, f = 64 * (FS / N);
  for (const w of Object.keys(dsp.WINDOWS)) {
    const s = new dsp.Spectrum(N, FS, w);
    s.process(sine(N, f, 0.5));
    assert.ok(Math.abs(s.db[64] - -6.02) < 0.02, w + ': ' + s.db[64]);
  }
});

test('peak() finds frequency and level of an off-bin sine', () => {
  const N = 4096;
  for (const w of ['hann', 'hamming', 'blackman', 'blackmanharris', 'flattop']) {
    for (const f of [440, 1000, 1005.86, 3333.3]) {
      const s = new dsp.Spectrum(N, FS, w);
      s.process(sine(N, f, 0.5));
      const p = s.peak(20, 20000);
      // Parabolic interpolation is least accurate for the flat-top window,
      // which is meant for amplitude, not frequency.
      assert.ok(Math.abs(p.freq - f) < (w === 'flattop' ? 3 : 1), `${w} ${f}: ${p.freq}`);
      assert.ok(Math.abs(p.db - -6.02) < 0.1, `${w} ${f}: ${p.db}`);
    }
  }
});

test('peak() returns null for silence', () => {
  const s = new dsp.Spectrum(1024, FS, 'hann');
  s.process(new Float32Array(1024));
  assert.equal(s.peak(20, 20000), null);
});

test('averaging smooths on power and first frame is not attenuated', () => {
  const N = 2048, s = new dsp.Spectrum(N, FS, 'hann');
  s.setAveraging(0.9);
  const f = 100 * (FS / N);
  s.process(sine(N, f, 1));
  assert.ok(Math.abs(s.db[100]) < 0.02);
  s.process(new Float32Array(N));
  assert.ok(Math.abs(s.db[100] - 10 * Math.log10(0.9)) < 0.02);
});

test('1/3-octave band of a 1 kHz sine reads the sine level', () => {
  const N = 8192, s = new dsp.Spectrum(N, FS, 'hann');
  s.process(sine(N, 1000, 1));
  const centers = dsp.thirdOctaveCenters(20, 20000);
  const lv = dsp.bandLevels(s, centers);
  const i = centers.findIndex((c) => Math.abs(c - 1000) < 1);
  assert.ok(i >= 0);
  assert.ok(Math.abs(lv[i]) < 0.3, String(lv[i]));
  assert.ok(lv[i - 3] < -40 && lv[i + 3] < -40);
});

test('third-octave centres are the base-2 series around 1 kHz', () => {
  const c = dsp.thirdOctaveCenters(20, 20000);
  assert.ok(Math.abs(c[0] - 19.69) < 0.1);
  assert.equal(c.length, 31);
  assert.ok(Math.abs(c[30] - 20159) < 1);
});

test('FreqAxis round-trips on both scales', () => {
  for (const mode of ['lin', 'log']) {
    const a = new dsp.FreqAxis(mode, 20, 24000);
    for (const f of [100, 1000, 12345]) assert.ok(Math.abs(a.toFreq(a.toPos(f)) - f) < 1e-6);
  }
  assert.equal(new dsp.FreqAxis('log', 20, 20000).toPos(20), 0);
});

test('sampleColumns takes the max when a column spans many bins', () => {
  const vals = Float32Array.from([0, 1, 5, 2, 0, 0, 0, 0]);
  const axis = new dsp.FreqAxis('lin', 0, 8);
  const cols = dsp.columnBins(axis, 2, 1);
  const out = dsp.sampleColumns(vals, cols);
  assert.deepEqual(Array.from(out), [5, 0]);
});

test('levels() of a full-scale sine', () => {
  const lv = dsp.levels(sine(4800, 1000, 1));
  assert.ok(Math.abs(lv.rmsDb - -3.01) < 0.01);
  assert.ok(Math.abs(lv.peakDb) < 0.01);
});

test('findTrigger finds a rising zero crossing', () => {
  const b = sine(1000, 480, 1, 48000); // period 100 samples, starts rising at 0
  const i = dsp.findTrigger(b, 10, 900, 0, 0.01);
  assert.ok(i === 100 || i === 101, String(i)); // sin(2*pi) rounds to a hair below 0
  assert.equal(dsp.findTrigger(new Float32Array(100), 0, 100, 0, 0.01), -1);
});

test('amplitude scales are odd, monotonic and keep full scale', () => {
  for (const [name, f] of Object.entries(dsp.AMP_SCALES)) {
    assert.ok(Math.abs(f(1) - 1) < 1e-9 && Math.abs(f(-1) + 1) < 1e-9, name);
    assert.equal(f(0.3), -f(-0.3));
    let last = -Infinity;
    for (let x = -1; x <= 1; x += 0.01) { assert.ok(f(x) >= last - 1e-12, name); last = f(x); }
  }
});

test('freqToNote', () => {
  assert.deepEqual(dsp.freqToNote(440), { midi: 69, name: 'A4', cents: 0 });
  assert.equal(dsp.freqToNote(261.63).name, 'C4');
  assert.equal(dsp.freqToNote(445).cents, 20);
  assert.equal(dsp.freqToNote(0), null);
});

test('formatHz and niceStep', () => {
  assert.equal(dsp.formatHz(500), '500');
  assert.equal(dsp.formatHz(1000), '1k');
  assert.equal(dsp.formatHz(2500), '2.5k');
  assert.equal(dsp.formatHz(20000), '20k');
  assert.equal(dsp.niceStep(3), 2);
  assert.equal(dsp.niceStep(7), 5);
  assert.equal(dsp.niceStep(0.13), 0.1);
});

test('freqTicks: log majors are 1-2-5 per decade within range', () => {
  const t = dsp.freqTicks(new dsp.FreqAxis('log', 20, 24000), 1000);
  assert.deepEqual(t.major.slice(0, 4), [20, 50, 100, 200]);
  assert.ok(t.major.every((f) => f >= 20 && f <= 24000));
});

test('colormap LUTs have 256 entries and hit their end stops', () => {
  for (const name of Object.keys(cmaps.MAPS)) {
    const L = cmaps.lut(name);
    assert.equal(L.length, 1024);
    const first = cmaps.MAPS[name].stops[0], last = cmaps.MAPS[name].stops.at(-1);
    const hex = (i) => '#' + [L[i], L[i + 1], L[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    assert.equal(hex(0), first);
    assert.equal(hex(1020), last);
  }
  assert.equal(cmaps.lut('nope'), cmaps.lut('magma'));
});
