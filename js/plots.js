/* WebAudioSpectrum: canvas renderers for the oscilloscope, spectrum and
 * spectrogram. Each view owns one <canvas>, draws at the device pixel ratio,
 * and keeps its own caches (column maps, peak hold, spectrogram history).
 * Depends on WAS.dsp and WAS.colormaps.
 */
(function (root) {
  'use strict';
  var WAS = root.WAS;
  var dsp = WAS.dsp, cmaps = WAS.colormaps;

  var THEME = {
    bg: '#07080c',
    plot: '#0b0c12',
    grid: 'rgba(255,255,255,0.055)',
    gridMajor: 'rgba(255,255,255,0.11)',
    axis: 'rgba(255,255,255,0.22)',
    text: 'rgba(232,232,242,0.62)',
    textStrong: 'rgba(245,245,250,0.92)',
    font: '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    scope: '#6dff9c',
    scopeGlow: 'rgba(80,255,140,0.16)',
    hold: 'rgba(255,255,255,0.55)'
  };
  var MARGIN = { l: 48, r: 12, t: 8, b: 22 };

  // ------------------------------------------------------------ base plot

  function Plot(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
  }

  /** Match the backing store to the element's size; returns true if changed. */
  Plot.prototype.resize = function () {
    var dpr = Math.max(1, Math.min(3, root.devicePixelRatio || 1));
    var cw = Math.max(1, this.canvas.clientWidth), ch = Math.max(1, this.canvas.clientHeight);
    var W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (W === this.canvas.width && H === this.canvas.height && dpr === this.dpr) return false;
    this.canvas.width = W;
    this.canvas.height = H;
    this.dpr = dpr;
    this.cssW = cw;
    this.cssH = ch;
    this.x0 = MARGIN.l;
    this.y0 = MARGIN.t;
    this.w = Math.max(10, cw - MARGIN.l - MARGIN.r);
    this.h = Math.max(10, ch - MARGIN.t - MARGIN.b);
    this.Wd = Math.max(1, Math.round(this.w * dpr));
    return true;
  };

  Plot.prototype.begin = function () {
    var c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = THEME.bg;
    c.fillRect(0, 0, this.cssW, this.cssH);
    c.fillStyle = THEME.plot;
    c.fillRect(this.x0, this.y0, this.w, this.h);
    c.font = THEME.font;
    return c;
  };

  Plot.prototype.contains = function (p) {
    return p && p.x >= this.x0 && p.x <= this.x0 + this.w && p.y >= this.y0 && p.y <= this.y0 + this.h;
  };

  Plot.prototype.frame = function () {
    var c = this.ctx;
    c.strokeStyle = THEME.axis;
    c.lineWidth = 1;
    c.strokeRect(this.x0 + 0.5, this.y0 + 0.5, this.w - 1, this.h - 1);
  };

  /** Vertical frequency gridlines, and labels along the bottom. */
  Plot.prototype.freqGrid = function (axis) {
    var c = this.ctx, t = dsp.freqTicks(axis, this.w), self = this;
    function xOf(f) { return Math.round(self.x0 + axis.toPos(f) * self.w) + 0.5; }
    c.lineWidth = 1;
    c.strokeStyle = THEME.grid;
    c.beginPath();
    t.minor.forEach(function (f) { var x = xOf(f); c.moveTo(x, self.y0); c.lineTo(x, self.y0 + self.h); });
    c.stroke();
    c.strokeStyle = THEME.gridMajor;
    c.beginPath();
    t.major.forEach(function (f) { var x = xOf(f); c.moveTo(x, self.y0); c.lineTo(x, self.y0 + self.h); });
    c.stroke();
    c.fillStyle = THEME.text;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    var lastRight = -Infinity;
    t.major.forEach(function (f) {
      var x = xOf(f), s = dsp.formatHz(f), half = c.measureText(s).width / 2;
      if (x - half < lastRight + 6 || x + half > self.x0 + self.w + 10) return;
      c.fillText(s, x, self.y0 + self.h + 5);
      lastRight = x + half;
    });
  };

  /** Horizontal gridlines with labels on the left; ticks = [{v, y, label}]. */
  Plot.prototype.yGrid = function (ticks) {
    var c = this.ctx, self = this;
    c.lineWidth = 1;
    c.strokeStyle = THEME.grid;
    c.beginPath();
    ticks.forEach(function (t) { var y = Math.round(t.y) + 0.5; c.moveTo(self.x0, y); c.lineTo(self.x0 + self.w, y); });
    c.stroke();
    c.fillStyle = THEME.text;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    ticks.forEach(function (t) {
      if (t.label !== undefined) c.fillText(t.label, self.x0 - 6, Math.max(self.y0 + 5, Math.min(self.y0 + self.h - 5, t.y)));
    });
  };

  /** Vertical gridlines with labels along the bottom; ticks = [{x, label}]. */
  Plot.prototype.xGrid = function (ticks) {
    var c = this.ctx, self = this;
    c.lineWidth = 1;
    c.strokeStyle = THEME.grid;
    c.beginPath();
    ticks.forEach(function (t) { var x = Math.round(t.x) + 0.5; c.moveTo(x, self.y0); c.lineTo(x, self.y0 + self.h); });
    c.stroke();
    c.fillStyle = THEME.text;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    ticks.forEach(function (t) {
      if (t.label === undefined) return;
      var half = c.measureText(t.label).width / 2, x = Math.max(half + 2, Math.min(self.cssW - half - 2, t.x));
      c.fillText(t.label, x, self.y0 + self.h + 5);
    });
  };

  Plot.prototype.crosshair = function (p, lines) {
    if (!this.contains(p)) return;
    var c = this.ctx;
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(Math.round(p.x) + 0.5, this.y0); c.lineTo(Math.round(p.x) + 0.5, this.y0 + this.h);
    c.moveTo(this.x0, Math.round(p.y) + 0.5); c.lineTo(this.x0 + this.w, Math.round(p.y) + 0.5);
    c.stroke();
    c.setLineDash([]);
    c.font = THEME.font;
    var pad = 6, lh = 15, tw = 0;
    lines.forEach(function (s) { tw = Math.max(tw, c.measureText(s).width); });
    var bw = tw + pad * 2, bh = lines.length * lh + pad * 2 - 3;
    var bx = p.x + 12, by = p.y + 12;
    if (bx + bw > this.x0 + this.w) bx = p.x - 12 - bw;
    if (by + bh > this.y0 + this.h) by = p.y - 12 - bh;
    c.fillStyle = 'rgba(8,8,14,0.82)';
    c.strokeStyle = 'rgba(255,255,255,0.16)';
    c.beginPath();
    if (c.roundRect) c.roundRect(bx, by, bw, bh, 5); else c.rect(bx, by, bw, bh);
    c.fill();
    c.stroke();
    c.fillStyle = THEME.textStrong;
    c.textAlign = 'left';
    c.textBaseline = 'top';
    lines.forEach(function (s, i) { c.fillText(s, bx + pad, by + pad + i * lh); });
    c.restore();
  };

  Plot.prototype.badge = function (text) {
    var c = this.ctx;
    c.save();
    c.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    var w = c.measureText(text).width + 12;
    var x = this.x0 + this.w - w - 6, y = this.y0 + 6;
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.fillRect(x, y, w, 17);
    c.fillStyle = '#ffd166';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(text, x + 6, y + 9);
    c.restore();
  };

  function dbTicks(plot, minDb, maxDb) {
    var span = maxDb - minDb, step = span > 100 ? 20 : 10, out = [];
    for (var d = Math.ceil(minDb / step) * step; d <= maxDb; d += step) {
      out.push({ v: d, y: plot.y0 + plot.h * (1 - (d - minDb) / span), label: String(d) });
    }
    return out;
  }

  function fmtFreq(f) {
    return f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 2 : 3) + ' kHz' : f.toFixed(f >= 100 ? 1 : 2) + ' Hz';
  }

  function noteText(f) {
    var n = dsp.freqToNote(f);
    if (!n || f < 16 || f > 20000) return '';
    return n.name + ' ' + (n.cents >= 0 ? '+' : '') + n.cents + '¢';
  }

  // ------------------------------------------------------------- spectrum

  function SpectrumView(canvas) {
    Plot.call(this, canvas);
    this.cols = null;
    this.colKey = '';
    this.vals = null;
    this.hold = null;
    this.holdKey = '';
    this.bandHold = null;
    this.bandVals = null;
  }
  SpectrumView.prototype = Object.create(Plot.prototype);

  /**
   * s: { axis, spec, minDb, maxDb, style: 'line' | 'bands', cmap, peakHold,
   *      advance (new data this frame), dt, hover, frozen, bands }
   */
  SpectrumView.prototype.draw = function (s) {
    var c = this.begin(), self = this;
    var span = s.maxDb - s.minDb;
    function yOf(db) { return self.y0 + self.h * (1 - (Math.max(s.minDb, Math.min(s.maxDb, db)) - s.minDb) / span); }

    this.freqGrid(s.axis);
    this.yGrid(dbTicks(this, s.minDb, s.maxDb));

    var spec = s.spec;
    if (spec) {
      var key = [this.Wd, s.axis.mode, s.axis.fMin, s.axis.fMax, spec.binHz, spec.bins].join('|');
      if (key !== this.colKey) {
        this.cols = dsp.columnBins(s.axis, this.Wd, spec.binHz);
        this.colKey = key;
        this.hold = null;
      }
      this.vals = dsp.sampleColumns(spec.db, this.cols, this.vals);
      var decay = 18 * (s.dt || 0.016); // dB per frame for peak hold
      c.save();
      c.beginPath();
      c.rect(this.x0, this.y0, this.w, this.h);
      c.clip();

      if (s.style === 'bands' && s.bands) {
        this.drawBands(c, s, yOf, decay);
      } else {
        this.drawLine(c, s, yOf, decay);
      }
      c.restore();
    }

    this.frame();
    if (s.frozen) this.badge('FROZEN');

    if (s.hover && this.contains(s.hover)) {
      var f = s.axis.toFreq((s.hover.x - this.x0) / this.w);
      var lines = [fmtFreq(f) + '  ' + noteText(f)];
      if (spec && this.vals) {
        var xi = Math.max(0, Math.min(this.Wd - 1, Math.floor((s.hover.x - this.x0) * this.dpr)));
        lines.push('trace ' + this.vals[xi].toFixed(1) + ' dB');
      }
      lines.push('cursor ' + (s.minDb + span * (1 - (s.hover.y - this.y0) / this.h)).toFixed(1) + ' dB');
      this.crosshair(s.hover, lines);
    }
  };

  SpectrumView.prototype.drawLine = function (c, s, yOf, decay) {
    var vals = this.vals, W = this.Wd, dpr = this.dpr, x0 = this.x0;
    var grad = c.createLinearGradient(0, this.y0 + this.h, 0, this.y0);
    for (var i = 0; i <= 4; i++) grad.addColorStop(i / 4, cmaps.css(s.cmap, 0.25 + 0.75 * (i / 4), 0.1 + 0.4 * (i / 4)));
    c.beginPath();
    c.moveTo(x0, this.y0 + this.h);
    for (var x = 0; x < W; x++) c.lineTo(x0 + (x + 0.5) / dpr, yOf(vals[x]));
    c.lineTo(x0 + this.w, this.y0 + this.h);
    c.closePath();
    c.fillStyle = grad;
    c.fill();

    c.beginPath();
    for (x = 0; x < W; x++) {
      var px = x0 + (x + 0.5) / dpr, py = yOf(vals[x]);
      if (x === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.lineWidth = 1.4;
    c.lineJoin = 'round';
    c.strokeStyle = cmaps.css(s.cmap, 0.88);
    c.stroke();

    if (s.peakHold) {
      if (!this.hold || this.hold.length !== W) { this.hold = new Float32Array(W); this.hold.set(vals); }
      var H = this.hold;
      if (s.advance) for (x = 0; x < W; x++) H[x] = Math.max(vals[x], H[x] - decay);
      c.beginPath();
      for (x = 0; x < W; x++) {
        var hx = x0 + (x + 0.5) / dpr, hy = yOf(H[x]);
        if (x === 0) c.moveTo(hx, hy); else c.lineTo(hx, hy);
      }
      c.lineWidth = 1;
      c.strokeStyle = THEME.hold;
      c.stroke();
    } else {
      this.hold = null;
    }
  };

  SpectrumView.prototype.drawBands = function (c, s, yOf, decay) {
    var b = s.bands, n = b.centers.length, e = Math.pow(2, 1 / 6), span = s.maxDb - s.minDb;
    if (!this.bandHold || this.bandHold.length !== n) { this.bandHold = new Float32Array(n).fill(-300); }
    for (var i = 0; i < n; i++) {
      var fc = b.centers[i];
      var xa = this.x0 + s.axis.toPos(fc / e) * this.w, xb = this.x0 + s.axis.toPos(fc * e) * this.w;
      var gap = Math.min(2, (xb - xa) * 0.18);
      var v = b.levels[i], y = yOf(v), t = (Math.max(s.minDb, v) - s.minDb) / span;
      var grad = c.createLinearGradient(0, this.y0 + this.h, 0, y);
      grad.addColorStop(0, cmaps.css(s.cmap, 0.25));
      grad.addColorStop(1, cmaps.css(s.cmap, 0.3 + 0.7 * t));
      c.fillStyle = grad;
      c.fillRect(xa + gap / 2, y, Math.max(1, xb - xa - gap), this.y0 + this.h - y);
      if (s.peakHold) {
        if (s.advance) this.bandHold[i] = Math.max(v, this.bandHold[i] - decay);
        c.fillStyle = THEME.hold;
        c.fillRect(xa + gap / 2, yOf(this.bandHold[i]) - 1, Math.max(1, xb - xa - gap), 2);
      }
    }
  };

  // ---------------------------------------------------------- spectrogram

  var Q_MIN = -160, Q_STEP = 1.5; // quantised history: dB = v / 1.5 - 160

  function SpectrogramView(canvas) {
    Plot.call(this, canvas);
    this.off = root.document.createElement('canvas');
    this.offCtx = this.off.getContext('2d');
    this.rows = 0;
    this.bins = 0;
    this.hist = null;
    this.head = 0;
    this.count = 0;
    this.key = '';
    this.tmpDb = null;
    this.vals = null;
    this.rowImg = null;
  }
  SpectrogramView.prototype = Object.create(Plot.prototype);

  SpectrogramView.prototype.clear = function () {
    this.count = 0;
    this.head = 0;
    if (this.hist) this.hist.fill(0);
    this.key = '';
  };

  SpectrogramView.prototype.ensure = function (s) {
    var rows = Math.max(16, Math.round(this.h)), bins = s.spec ? s.spec.bins : 0;
    if (rows !== this.rows || bins !== this.bins) {
      this.rows = rows;
      this.bins = bins;
      this.hist = bins ? new Uint8Array(rows * bins) : null;
      this.head = 0;
      this.count = 0;
      this.key = '';
    }
    var key = [this.Wd, rows, bins, s.axis.mode, s.axis.fMin, s.axis.fMax, s.spec ? s.spec.binHz : 0, s.cmap, s.minDb, s.maxDb].join('|');
    if (key !== this.key) {
      this.key = key;
      this.off.width = this.Wd;
      this.off.height = rows;
      this.cols = s.spec ? dsp.columnBins(s.axis, this.Wd, s.spec.binHz) : null;
      this.rowImg = this.offCtx.createImageData(this.Wd, 1);
      this.rerender(s);
    }
  };

  SpectrogramView.prototype.colorRow = function (vals, data, off, s) {
    var L = cmaps.lut(s.cmap), span = s.maxDb - s.minDb;
    for (var x = 0; x < vals.length; x++) {
      var t = (vals[x] - s.minDb) / span;
      var i = (t <= 0 ? 0 : t >= 1 ? 255 : (t * 255) | 0) * 4, o = off + x * 4;
      data[o] = L[i]; data[o + 1] = L[i + 1]; data[o + 2] = L[i + 2]; data[o + 3] = 255;
    }
  };

  SpectrogramView.prototype.rowDb = function (r) {
    var bins = this.bins, base = r * bins, H = this.hist;
    if (!this.tmpDb || this.tmpDb.length !== bins) this.tmpDb = new Float32Array(bins);
    for (var k = 0; k < bins; k++) this.tmpDb[k] = H[base + k] / Q_STEP + Q_MIN;
    return this.tmpDb;
  };

  /** Redraw every stored row (after a change of scale, colours or size). */
  SpectrogramView.prototype.rerender = function (s) {
    var img = this.offCtx.createImageData(this.Wd, this.rows);
    var L = cmaps.lut(s.cmap);
    for (var i = 0; i < img.data.length; i += 4) { img.data[i] = L[0]; img.data[i + 1] = L[1]; img.data[i + 2] = L[2]; img.data[i + 3] = 255; }
    if (this.cols && this.hist) {
      for (var j = 0; j < this.count; j++) {
        var r = (this.head + j) % this.rows;
        this.vals = dsp.sampleColumns(this.rowDb(r), this.cols, this.vals);
        this.colorRow(this.vals, img.data, r * this.Wd * 4, s);
      }
    }
    this.offCtx.putImageData(img, 0, 0);
  };

  /** Add the newest spectrum as one row. */
  SpectrogramView.prototype.push = function (s) {
    this.ensure(s);
    var spec = s.spec, bins = this.bins, H = this.hist;
    this.head = (this.head - 1 + this.rows) % this.rows;
    var base = this.head * bins;
    for (var k = 0; k < bins; k++) {
      var q = Math.round((spec.db[k] - Q_MIN) * Q_STEP);
      H[base + k] = q < 0 ? 0 : q > 255 ? 255 : q;
    }
    this.count = Math.min(this.rows, this.count + 1);
    this.vals = dsp.sampleColumns(spec.db, this.cols, this.vals);
    this.colorRow(this.vals, this.rowImg.data, 0, s);
    this.offCtx.putImageData(this.rowImg, 0, this.head);
  };

  /** s: { axis, spec, minDb, maxDb, cmap, rowsPerSec, hover, frozen } */
  SpectrogramView.prototype.draw = function (s) {
    var c = this.begin(), self = this;
    if (s.spec) this.ensure(s);
    if (s.spec && this.count) {
      var rows = this.rows, head = this.head, rh = this.h / rows;
      c.imageSmoothingEnabled = true;
      var top = rows - head;
      c.drawImage(this.off, 0, head, this.Wd, top, this.x0, this.y0, this.w, top * rh);
      if (head > 0) c.drawImage(this.off, 0, 0, this.Wd, head, this.x0, this.y0 + top * rh, this.w, head * rh);
    }
    // Light grid over the image.
    this.freqGrid(s.axis);
    var rps = s.rowsPerSec || 60, totalSec = this.h / rps;
    var step = dsp.niceStep(totalSec / Math.max(2, this.h / 45)), ticks = [];
    for (var t = 0; t <= totalSec + 1e-9; t += step) {
      ticks.push({ y: this.y0 + (t * rps / Math.max(1, this.rows)) * this.h, label: t === 0 ? 'now' : '-' + (step < 1 ? t.toFixed(1) : Math.round(t)) + 's' });
    }
    this.yGrid(ticks);
    this.frame();
    if (s.frozen) this.badge('FROZEN');

    if (s.hover && this.contains(s.hover)) {
      var f = s.axis.toFreq((s.hover.x - this.x0) / this.w);
      var rowsAgo = Math.floor((s.hover.y - this.y0) / this.h * this.rows);
      var lines = [fmtFreq(f) + '  ' + noteText(f), (rowsAgo / rps).toFixed(2) + ' s ago'];
      if (s.spec && this.hist && rowsAgo < this.count) {
        var r = (this.head + rowsAgo) % this.rows, k = Math.min(this.bins - 1, Math.round(f / s.spec.binHz));
        lines.push((this.hist[r * this.bins + k] / Q_STEP + Q_MIN).toFixed(1) + ' dB');
      }
      self.crosshair(s.hover, lines);
    }
  };

  // ----------------------------------------------------------- oscilloscope

  var AMP_TICKS = {
    linear: [[1, '1'], [0.5, '.5'], [0, '0'], [-0.5, '-.5'], [-1, '-1']],
    mulaw: [[1, '1'], [0.1, '.1'], [0.01, '.01'], [0, '0'], [-0.01, '-.01'], [-0.1, '-.1'], [-1, '-1']],
    db: [[1, '0dB'], [0.1, '-20'], [0.01, '-40'], [-0.01, '-40'], [-0.1, '-20'], [-1, '0dB']]
  };

  function ScopeView(canvas) {
    Plot.call(this, canvas);
  }
  ScopeView.prototype = Object.create(Plot.prototype);

  /** s: { buf, sampleRate, spanMs, scale, hover, frozen } */
  ScopeView.prototype.draw = function (s) {
    var c = this.begin(), self = this;
    var amp = dsp.AMP_SCALES[s.scale] || dsp.AMP_SCALES.linear;
    var mid = this.y0 + this.h / 2, half = this.h / 2 - 2;
    function yOf(v) { return mid - amp(Math.max(-1, Math.min(1, v))) * half; }

    // Time grid.
    var spanMs = s.spanMs, step = dsp.niceStep(spanMs / Math.max(2, this.w / 90));
    c.strokeStyle = THEME.grid;
    c.lineWidth = 1;
    c.beginPath();
    for (var t = step; t < spanMs; t += step) {
      var gx = Math.round(this.x0 + (t / spanMs) * this.w) + 0.5;
      c.moveTo(gx, this.y0); c.lineTo(gx, this.y0 + this.h);
    }
    c.stroke();
    c.fillStyle = THEME.text;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    for (t = step; t < spanMs; t += step) {
      c.fillText((step < 1 ? t.toFixed(1) : Math.round(t)) + '', this.x0 + (t / spanMs) * this.w, this.y0 + this.h + 5);
    }
    this.yGrid((AMP_TICKS[s.scale] || AMP_TICKS.linear).map(function (p) { return { y: yOf(p[0]), label: p[1] }; }));
    c.strokeStyle = THEME.gridMajor;
    c.beginPath();
    c.moveTo(this.x0, Math.round(mid) + 0.5); c.lineTo(this.x0 + this.w, Math.round(mid) + 0.5);
    c.stroke();

    var trig = false;
    if (s.buf) {
      var buf = s.buf, len = buf.length, fs = s.sampleRate;
      var n = Math.min(len - 1, Math.max(8, Math.round((spanMs / 1000) * fs)));
      var search = Math.min(len - n, Math.round(fs * 0.05));
      var start = dsp.findTrigger(buf, len - n - search, len - n, 0, 0.005);
      trig = start >= 0;
      if (!trig) start = len - n;
      var W = this.Wd, per = n / W, dpr = this.dpr;
      c.save();
      c.beginPath();
      c.rect(this.x0, this.y0, this.w, this.h);
      c.clip();
      c.beginPath();
      if (per >= 2) {
        for (var x = 0; x < W; x++) {
          var a = start + Math.floor(x * per), b = Math.min(len, start + Math.floor((x + 1) * per));
          var lo = buf[a], hi = buf[a];
          for (var i = a + 1; i < b; i++) { var v = buf[i]; if (v < lo) lo = v; else if (v > hi) hi = v; }
          var px = this.x0 + (x + 0.5) / dpr;
          if (x === 0) c.moveTo(px, yOf(hi)); else c.lineTo(px, yOf(hi));
          c.lineTo(px, yOf(lo));
        }
      } else {
        for (var j = 0; j <= n; j++) {
          var sx = this.x0 + (j / n) * this.w, sy = yOf(buf[start + j]);
          if (j === 0) c.moveTo(sx, sy); else c.lineTo(sx, sy);
        }
      }
      c.lineJoin = 'round';
      c.strokeStyle = THEME.scopeGlow;
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = THEME.scope;
      c.lineWidth = 1.4;
      c.stroke();
      c.restore();
    }
    this.frame();
    c.save();
    c.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    c.fillStyle = trig ? 'rgba(109,255,156,0.8)' : 'rgba(255,255,255,0.35)';
    c.textAlign = 'left';
    c.textBaseline = 'top';
    if (s.buf) c.fillText(trig ? 'TRIG ↑ 0' : 'FREE RUN', this.x0 + 8, this.y0 + 7);
    c.restore();
    if (s.frozen) this.badge('FROZEN');

    if (s.hover && this.contains(s.hover)) {
      var tm = ((s.hover.x - this.x0) / this.w) * spanMs;
      var yv = (mid - s.hover.y) / half;
      // invert the amplitude map numerically (it is monotonic)
      var lo2 = -1, hi2 = 1;
      for (var it = 0; it < 30; it++) { var m = (lo2 + hi2) / 2; if (amp(m) < yv) lo2 = m; else hi2 = m; }
      self.crosshair(s.hover, [tm.toFixed(2) + ' ms', 'amplitude ' + ((lo2 + hi2) / 2).toFixed(3)]);
    }
  };

  WAS.plots = { Plot: Plot, SpectrumView: SpectrumView, SpectrogramView: SpectrogramView, ScopeView: ScopeView, THEME: THEME, fmtFreq: fmtFreq };
})(this);
