/* WebAudioSpectrum: signal processing.
 *
 * Pure functions and small classes with no DOM or Web Audio dependency, so the
 * same file runs in the browser (as WAS.dsp) and under `node --test`.
 *
 * Conventions
 *   - Amplitudes are in dBFS: a full-scale sine (peak 1.0) reads 0 dB at its
 *     bin, whatever the window, because each window's coherent gain is divided
 *     out.
 *   - Windows are periodic (DFT-even, divide by N), the usual choice for
 *     spectral analysis.
 *   - The spectrum keeps averaged power per bin; dB is derived from it, so
 *     averaging is done on power, not on dB.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.WAS = root.WAS || {}).dsp = api;
})(this, function () {
  'use strict';

  // ---------------------------------------------------------------- windows

  var WINDOWS = {
    rect: { label: 'Rectangular', a: [1] },
    hann: { label: 'Hann', a: [0.5, 0.5] },
    hamming: { label: 'Hamming', a: [0.54, 0.46] },
    blackman: { label: 'Blackman', a: [0.42, 0.5, 0.08] },
    blackmanharris: { label: 'Blackman-Harris', a: [0.35875, 0.48829, 0.14128, 0.01168] },
    flattop: { label: 'Flat top', a: [0.21557895, 0.41663158, 0.277263158, 0.083578947, 0.006947368] }
  };

  /** Cosine-sum window of length N with its coherent gain and ENBW (in bins). */
  function makeWindow(type, N) {
    var def = WINDOWS[type] || WINDOWS.hann;
    var a = def.a;
    var w = new Float32Array(N);
    var sum = 0, sum2 = 0;
    for (var n = 0; n < N; n++) {
      var v = a[0];
      for (var k = 1; k < a.length; k++) {
        v += (k % 2 ? -1 : 1) * a[k] * Math.cos((2 * Math.PI * k * n) / N);
      }
      w[n] = v;
      sum += v;
      sum2 += v * v;
    }
    var cg = sum / N;
    return {
      type: type, w: w, cg: cg, enbw: (N * sum2) / (sum * sum),
      /** |W(d)| / W(0): response to a tone d bins away from a bin centre. */
      gainAt: function (d) {
        if (!d) return 1;
        var re = 0, im = 0, step = (2 * Math.PI * d) / N;
        for (var n = 0; n < N; n++) { re += w[n] * Math.cos(step * n); im -= w[n] * Math.sin(step * n); }
        return Math.max(1e-6, Math.sqrt(re * re + im * im) / sum);
      }
    };
  }

  // -------------------------------------------------------------------- FFT

  /** Radix-2 complex FFT with precomputed bit-reversal and twiddle tables. */
  function FFT(N) {
    if (N < 2 || (N & (N - 1)) !== 0) throw new Error('FFT size must be a power of two');
    this.N = N;
    var bits = Math.round(Math.log2(N));
    this.rev = new Uint32Array(N);
    for (var i = 0; i < N; i++) {
      var r = 0, x = i;
      for (var b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1; }
      this.rev[i] = r;
    }
    this.cos = new Float64Array(N / 2);
    this.sin = new Float64Array(N / 2);
    for (var k = 0; k < N / 2; k++) {
      this.cos[k] = Math.cos((2 * Math.PI * k) / N);
      this.sin[k] = -Math.sin((2 * Math.PI * k) / N);
    }
  }

  /** In-place forward transform of (re, im). */
  FFT.prototype.transform = function (re, im) {
    var N = this.N, rev = this.rev, C = this.cos, S = this.sin;
    for (var i = 0; i < N; i++) {
      var j = rev[i];
      if (j > i) {
        var t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (var size = 2; size <= N; size <<= 1) {
      var half = size >> 1, step = N / size;
      for (var start = 0; start < N; start += size) {
        for (var m = 0, tw = 0; m < half; m++, tw += step) {
          var a = start + m, b = a + half;
          var wr = C[tw], wi = S[tw];
          var tr = wr * re[b] - wi * im[b];
          var ti = wr * im[b] + wi * re[b];
          re[b] = re[a] - tr; im[b] = im[a] - ti;
          re[a] += tr; im[a] += ti;
        }
      }
    }
  };

  // --------------------------------------------------------------- spectrum

  var DB_FLOOR = -200;

  function powerToDb(p) {
    return p > 1e-20 ? 10 * Math.log10(p) : DB_FLOOR;
  }

  /**
   * Spectrum of a real signal: window, FFT, power in amplitude² units
   * (full-scale sine = 1), optional exponential averaging, dB per bin.
   */
  function Spectrum(N, sampleRate, windowType) {
    this.N = N;
    this.bins = N / 2 + 1;
    this.sampleRate = sampleRate;
    this.binHz = sampleRate / N;
    this.fft = new FFT(N);
    this.re = new Float64Array(N);
    this.im = new Float64Array(N);
    this.power = new Float64Array(this.bins);
    this.db = new Float32Array(this.bins).fill(DB_FLOOR);
    this.alpha = 0;
    this.fresh = true;
    this.setWindow(windowType || 'hann');
  }

  Spectrum.prototype.setWindow = function (type) {
    this.window = makeWindow(type, this.N);
  };

  /** alpha in [0, 1): weight of the previous average (0 = no averaging). */
  Spectrum.prototype.setAveraging = function (alpha) {
    this.alpha = Math.max(0, Math.min(0.99, alpha));
  };

  Spectrum.prototype.reset = function () {
    this.power.fill(0);
    this.db.fill(DB_FLOOR);
    this.fresh = true;
  };

  /** Analyse the newest N samples of `time` (Float32Array, values in [-1, 1]). */
  Spectrum.prototype.process = function (time) {
    var N = this.N, re = this.re, im = this.im, w = this.window.w;
    var off = time.length - N;
    for (var i = 0; i < N; i++) { re[i] = time[off + i] * w[i]; im[i] = 0; }
    this.fft.transform(re, im);
    var norm = 1 / (N * this.window.cg);
    var a = this.fresh ? 0 : this.alpha;
    var P = this.power, D = this.db, last = this.bins - 1;
    for (var k = 0; k <= last; k++) {
      var scale = (k === 0 || k === last) ? norm : 2 * norm;
      var p = (re[k] * re[k] + im[k] * im[k]) * scale * scale;
      P[k] = a * P[k] + (1 - a) * p;
      D[k] = powerToDb(P[k]);
    }
    this.fresh = false;
  };

  /**
   * Strongest bin between fLo and fHi, refined by parabolic interpolation on
   * dB. Returns { freq, db, bin } or null when nothing is above `minDb`.
   */
  Spectrum.prototype.peak = function (fLo, fHi, minDb) {
    var D = this.db;
    var k0 = Math.max(1, Math.ceil(fLo / this.binHz));
    var k1 = Math.min(this.bins - 2, Math.floor(fHi / this.binHz));
    var best = -1, bestDb = -Infinity;
    for (var k = k0; k <= k1; k++) if (D[k] > bestDb) { bestDb = D[k]; best = k; }
    if (best < 0 || bestDb < (minDb === undefined ? -120 : minDb)) return null;
    var y0 = D[best - 1], y1 = D[best], y2 = D[best + 1];
    var den = y0 - 2 * y1 + y2;
    var d = den < 0 ? 0.5 * (y0 - y2) / den : 0;
    if (!(Math.abs(d) <= 0.5)) d = 0;
    // Amplitude: undo the window's scalloping loss at offset d, measured from
    // the window's own transform (exact for a pure tone).
    return { freq: (best + d) * this.binHz, db: y1 - 20 * Math.log10(this.window.gainAt(d)), bin: best + d };
  };

  // ------------------------------------------------------ fractional octave

  /**
   * Centre frequencies of the 1/3-octave bands (base-2, 1 kHz reference) whose
   * nominal centres lie in [fMin, fMax]: 20 Hz to 20 kHz gives the usual 31.
   */
  function thirdOctaveCenters(fMin, fMax) {
    var out = [], e = Math.pow(2, 1 / 6);
    for (var n = -20; n <= 14; n++) {
      var fc = 1000 * Math.pow(2, n / 3);
      if (fc * e > fMin && fc / e < fMax) out.push(fc);
    }
    return out;
  }

  /**
   * Level of each 1/3-octave band in dBFS, from a Spectrum's averaged power.
   * Band power is divided by the window's ENBW so that a sine in a band reads
   * its own level. Bands narrower than a bin take the nearest bin.
   */
  function bandLevels(spec, centers, out) {
    var P = spec.power, binHz = spec.binHz, enbw = spec.window.enbw, last = spec.bins - 1;
    out = out || new Float32Array(centers.length);
    var e = Math.pow(2, 1 / 6);
    for (var i = 0; i < centers.length; i++) {
      var lo = centers[i] / e, hi = centers[i] * e;
      var k0 = Math.ceil(lo / binHz), k1 = Math.min(last, Math.floor(hi / binHz - 1e-9));
      var sum = 0;
      if (k1 < k0) {
        sum = P[Math.min(last, Math.round(centers[i] / binHz))];
      } else {
        for (var k = k0; k <= k1; k++) sum += P[k];
        sum /= enbw;
      }
      out[i] = powerToDb(sum);
    }
    return out;
  }

  // ------------------------------------------------------- frequency mapping

  /** Map between frequency and a 0..1 position on a linear or log axis. */
  function FreqAxis(mode, fMin, fMax) {
    this.mode = mode;
    this.fMin = mode === 'log' ? Math.max(1, fMin) : 0;
    this.fMax = fMax;
    this.lMin = Math.log(this.fMin);
    this.lSpan = Math.log(fMax) - this.lMin;
  }
  FreqAxis.prototype.toPos = function (f) {
    if (this.mode === 'log') return (Math.log(Math.max(f, 1e-9)) - this.lMin) / this.lSpan;
    return f / this.fMax;
  };
  FreqAxis.prototype.toFreq = function (p) {
    if (this.mode === 'log') return Math.exp(this.lMin + p * this.lSpan);
    return p * this.fMax;
  };

  /**
   * For W screen columns, the fractional bin range each column covers. Used to
   * resample a spectrum to pixels: columns that span several bins take the
   * maximum, narrower ones interpolate.
   */
  function columnBins(axis, W, binHz) {
    var b0 = new Float32Array(W), b1 = new Float32Array(W);
    for (var x = 0; x < W; x++) {
      b0[x] = axis.toFreq(x / W) / binHz;
      b1[x] = axis.toFreq((x + 1) / W) / binHz;
    }
    return { b0: b0, b1: b1, W: W };
  }

  function sampleColumns(values, cols, out) {
    var n = values.length, W = cols.W, B0 = cols.b0, B1 = cols.b1;
    out = out && out.length === W ? out : new Float32Array(W);
    for (var x = 0; x < W; x++) {
      var b0 = B0[x], b1 = B1[x], v;
      if (b1 - b0 >= 1) {
        var k = Math.max(0, Math.floor(b0)), kEnd = Math.min(n - 1, Math.ceil(b1) - 1);
        v = values[Math.min(k, n - 1)];
        for (k++; k <= kEnd; k++) if (values[k] > v) v = values[k];
      } else {
        var c = (b0 + b1) / 2, i = Math.floor(c), f = c - i;
        if (i >= n - 1) v = values[n - 1];
        else if (i < 0) v = values[0];
        else v = values[i] + (values[i + 1] - values[i]) * f;
      }
      out[x] = v;
    }
    return out;
  }

  // ------------------------------------------------------------ time domain

  /** RMS and peak of a buffer, in dBFS (RMS of a full-scale sine is -3.01). */
  function levels(buf) {
    var s = 0, pk = 0;
    for (var i = 0; i < buf.length; i++) {
      var v = buf[i], a = v < 0 ? -v : v;
      s += v * v;
      if (a > pk) pk = a;
    }
    var rms = Math.sqrt(s / buf.length);
    return { rms: rms, peak: pk, rmsDb: rms > 0 ? 20 * Math.log10(rms) : DB_FLOOR, peakDb: pk > 0 ? 20 * Math.log10(pk) : DB_FLOOR };
  }

  /**
   * First rising crossing of `level` in buf[from..to) after the signal has been
   * below level - hysteresis. Returns -1 when there is none (free-run).
   */
  function findTrigger(buf, from, to, level, hysteresis) {
    var armed = false, lo = level - hysteresis;
    for (var i = Math.max(1, from); i < to; i++) {
      if (buf[i] < lo) armed = true;
      else if (armed && buf[i - 1] < level && buf[i] >= level) return i;
    }
    return -1;
  }

  /** Amplitude maps for the oscilloscope, odd-symmetric, [-1, 1] -> [-1, 1]. */
  var AMP_SCALES = {
    linear: function (x) { return x; },
    mulaw: function (x) {
      var a = x < 0 ? -x : x;
      var y = Math.log(1 + 255 * Math.min(1, a)) / Math.log(256);
      return x < 0 ? -y : y;
    },
    db: function (x) {
      var a = x < 0 ? -x : x;
      var y = a > 1e-3 ? 1 + (20 * Math.log10(Math.min(1, a))) / 60 : 0;
      return x < 0 ? -y : y;
    }
  };

  // ------------------------------------------------------------------ notes

  var NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  /** Nearest equal-tempered note (A4 = 440 Hz) and the offset in cents. */
  function freqToNote(f, a4) {
    if (!(f > 0)) return null;
    var m = 69 + 12 * Math.log2(f / (a4 || 440));
    var n = Math.round(m);
    return { midi: n, name: NOTE_NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1), cents: Math.round((m - n) * 100) };
  }

  // ------------------------------------------------------------------ ticks

  function formatHz(f) {
    if (f >= 1000) {
      var k = f / 1000;
      return (k >= 10 || k === Math.round(k) ? Math.round(k) : Math.round(k * 10) / 10) + 'k';
    }
    return String(Math.round(f));
  }

  /** A 1-2-5 step near `target`. */
  function niceStep(target) {
    var p = Math.pow(10, Math.floor(Math.log10(target)));
    var m = target / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }

  /** Major (labelled) and minor gridline frequencies for an axis `px` wide. */
  function freqTicks(axis, px) {
    var major = [], minor = [];
    if (axis.mode === 'log') {
      for (var d = 1; d <= 100000; d *= 10) {
        for (var m = 1; m < 10; m++) {
          var f = d * m;
          if (f < axis.fMin || f > axis.fMax) continue;
          if (m === 1 || m === 2 || m === 5) major.push(f); else minor.push(f);
        }
      }
      // Thin labels when the axis is narrow: drop 2x and 5x first.
      if (px < 520) {
        major = major.filter(function (f) {
          var m = f / Math.pow(10, Math.floor(Math.log10(f) + 1e-9));
          if (Math.round(m) !== 1) { minor.push(f); return false; }
          return true;
        });
      }
    } else {
      var step = niceStep(axis.fMax / Math.max(2, px / 80));
      for (var f2 = step; f2 < axis.fMax; f2 += step) major.push(f2);
      for (var f3 = step / 2; f3 < axis.fMax; f3 += step) minor.push(f3);
    }
    return { major: major, minor: minor };
  }

  return {
    WINDOWS: WINDOWS,
    DB_FLOOR: DB_FLOOR,
    makeWindow: makeWindow,
    FFT: FFT,
    Spectrum: Spectrum,
    powerToDb: powerToDb,
    thirdOctaveCenters: thirdOctaveCenters,
    bandLevels: bandLevels,
    FreqAxis: FreqAxis,
    columnBins: columnBins,
    sampleColumns: sampleColumns,
    levels: levels,
    findTrigger: findTrigger,
    AMP_SCALES: AMP_SCALES,
    freqToNote: freqToNote,
    formatHz: formatHz,
    niceStep: niceStep,
    freqTicks: freqTicks
  };
});
