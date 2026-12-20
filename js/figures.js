/* WebAudioSpectrum: live figures for the Primer. Each figure is a bitwrench
 * component: canvases drawn with the analyzer's own Plot class and dsp.js, and
 * a few controls. A Markdown fence  ```figure name```  becomes one of these.
 * Depends on bw, WAS.dsp, WAS.plots.
 */
(function (root) {
  'use strict';
  var bw = root.bw, WAS = root.WAS, dsp = WAS.dsp, plots = WAS.plots;
  var GREEN = '#6dff9c', CORAL = '#ff7360', GOLD = '#ffd166', GRAY = 'rgba(255,255,255,0.35)', VIOLET = '#b794f6';
  var uid = 0;

  // ------------------------------------------------------------- helpers

  function slider(label, min, max, step, value, fmt, onInput) {
    var id = 'was_fv_' + (++uid);
    return { t: 'label', a: { class: 'was_group' }, c: [
      { t: 'span', a: { class: 'was_label' }, c: label },
      { t: 'input', a: { type: 'range', class: 'was_range', min: min, max: max, step: step, value: value, 'aria-label': label,
        oninput: function (e) { var v = +e.target.value; bw.patch(id, fmt(v)); onInput(v); } } },
      { t: 'span', a: { id: id, class: 'was_num' }, c: fmt(value) }
    ] };
  }

  function choice(label, options, cur, onPick) {
    return { t: 'label', a: { class: 'was_group' }, c: [
      { t: 'span', a: { class: 'was_label' }, c: label },
      { t: 'select', a: { class: 'was_select', 'aria-label': label, onchange: function (e) { onPick(e.target.value); } },
        c: options.map(function (o) { return { t: 'option', a: { value: o.v, selected: o.v === cur }, c: o.label }; }) }
    ] };
  }

  function line(p, n, xOf, yOf, color, width, dash) {
    var c = p.ctx;
    c.save();
    c.beginPath();
    c.rect(p.x0, p.y0, p.w, p.h);
    c.clip();
    c.beginPath();
    for (var i = 0; i < n; i++) { var x = xOf(i), y = yOf(i); if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.strokeStyle = color;
    c.lineWidth = width || 1.5;
    c.lineJoin = 'round';
    if (dash) c.setLineDash(dash);
    c.stroke();
    c.restore();
  }

  /** Key in the top-right corner, on a dark box so it never hides behind a trace. */
  function legend(p, items) {
    var c = p.ctx, pad = 7, gap = 14, widths;
    c.save();
    c.font = plots.THEME.font;
    widths = items.map(function (it) { return 17 + c.measureText(it[1]).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + gap * (items.length - 1) + pad * 2;
    if (total > p.w * 0.7) { c.restore(); return; } // narrow screens: the caption says it
    var x = p.x0 + p.w - total - 6, y = p.y0 + 6;
    c.fillStyle = 'rgba(7,8,12,0.82)';
    c.strokeStyle = 'rgba(255,255,255,0.1)';
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, total, 20, 4); else c.rect(x, y, total, 20);
    c.fill();
    c.stroke();
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    x += pad;
    items.forEach(function (it, i) {
      c.fillStyle = it[0];
      c.fillRect(x, y + 9, 12, 3);
      c.fillStyle = plots.THEME.textStrong;
      c.fillText(it[1], x + 17, y + 10.5);
      x += widths[i] + gap;
    });
    c.restore();
  }

  function ampTicks(p, mid, half, vals) {
    return vals.map(function (v) { return { y: mid - v * half, label: String(v) }; });
  }

  function dbTicks(p, minDb, maxDb, step) {
    var out = [];
    for (var d = maxDb; d >= minDb; d -= step) out.push({ y: p.y0 + p.h * (maxDb - d) / (maxDb - minDb), label: String(d) });
    return out;
  }

  // ------------------------------------------------------------- figures

  var FIGS = {};

  // Sampling and aliasing: a 1 kHz sample rate and a tone you can move past Nyquist.
  FIGS.sampling = {
    panels: 1,
    state: { f: 130, fs: 1000 },
    controls: function (s, redraw) {
      return [slider('Tone', 10, 990, 10, s.f, function (v) { return v + ' Hz'; }, function (v) { s.f = v; redraw(); })];
    },
    caption: function (s) {
      var m = s.f % s.fs, alias = m > s.fs / 2 ? s.fs - m : m;
      return s.f <= s.fs / 2
        ? 'Sample rate 1000 Hz, Nyquist 500 Hz. A ' + s.f + ' Hz tone is below Nyquist: the samples (dots) describe it exactly.'
        : 'A ' + s.f + ' Hz tone is above the 500 Hz Nyquist limit. Its samples are identical to those of a ' + alias + ' Hz tone (dashed): it has aliased.';
    },
    draw: function (P, s) {
      var p = P[0], c = p.begin(), span = 0.03, mid = p.y0 + p.h / 2, half = p.h / 2 - 8;
      var ticks = [];
      for (var t = 0; t <= span + 1e-9; t += 0.005) ticks.push({ x: p.x0 + (t / span) * p.w, label: Math.round(t * 1000) + ' ms' });
      p.xGrid(ticks);
      p.yGrid(ampTicks(p, mid, half, [1, 0, -1]));
      var n = 600;
      var xOf = function (i) { return p.x0 + (i / (n - 1)) * p.w; };
      line(p, n, xOf, function (i) { return mid - Math.sin(2 * Math.PI * s.f * (i / (n - 1)) * span) * half; }, GRAY, 1.2);
      var m = s.f % s.fs, above = m > s.fs / 2, fa = above ? s.fs - m : m, sign = above ? -1 : 1;
      if (s.f > s.fs / 2) {
        line(p, n, xOf, function (i) { return mid - sign * Math.sin(2 * Math.PI * fa * (i / (n - 1)) * span) * half; }, CORAL, 2, [6, 4]);
      }
      c.fillStyle = GREEN;
      var count = Math.floor(span * s.fs);
      for (var k = 0; k <= count; k++) {
        var tt = k / s.fs, x = p.x0 + (tt / span) * p.w, y = mid - Math.sin(2 * Math.PI * s.f * tt) * half;
        c.beginPath(); c.arc(x, y, 3.2, 0, 2 * Math.PI); c.fill();
      }
      p.frame();
      legend(p, s.f > s.fs / 2 ? [[GRAY, 'tone'], [GREEN, 'samples'], [CORAL, 'what the samples describe']] : [[GRAY, 'tone'], [GREEN, 'samples']]);
    }
  };

  // Quantization: a sine rounded to B bits.
  FIGS.quantization = {
    panels: 1,
    state: { bits: 3 },
    controls: function (s, redraw) {
      return [slider('Bits', 1, 10, 1, s.bits, function (v) { return v + (v === 1 ? ' bit' : ' bits'); }, function (v) { s.bits = v; redraw(); })];
    },
    caption: function (s) {
      return s.bits + ' bits give ' + Math.pow(2, s.bits) + ' levels. Signal-to-quantization-noise ratio for a full-scale sine: about ' +
        (6.02 * s.bits + 1.76).toFixed(1) + ' dB. The red trace is the rounding error, magnified 4×.';
    },
    draw: function (P, s) {
      var p = P[0];
      p.begin();
      var mid = p.y0 + p.h / 2, half = p.h / 2 - 8, n = 800, levels = Math.pow(2, s.bits), q = 2 / levels;
      var ticks = [];
      ['0', '1/4', '1/2', '3/4', '1 cycle'].forEach(function (l, i) { ticks.push({ x: p.x0 + (i / 4) * p.w, label: l }); });
      p.xGrid(ticks);
      p.yGrid(ampTicks(p, mid, half, [1, 0.5, 0, -0.5, -1]));
      var xOf = function (k) { return p.x0 + (k / (n - 1)) * p.w; };
      var sig = function (k) { return 0.95 * Math.sin(2 * Math.PI * k / (n - 1)); };
      // mid-rise quantizer: 2^B levels at ±q/2, ±3q/2, … ±(1 − q/2)
      var quant = function (v) { return Math.max(-1 + q / 2, Math.min(1 - q / 2, (Math.floor(v / q) + 0.5) * q)); };
      line(p, n, xOf, function (k) { return mid - sig(k) * half; }, GRAY, 1.2);
      line(p, n, xOf, function (k) { return mid - quant(sig(k)) * half; }, GREEN, 2);
      line(p, n, xOf, function (k) { return mid - 4 * (quant(sig(k)) - sig(k)) * half; }, CORAL, 1);
      p.frame();
      legend(p, [[GRAY, 'original'], [GREEN, 'quantized'], [CORAL, 'error ×4']]);
    }
  };

  // Fourier series: build a waveform from harmonics.
  var SERIES = {
    square: { label: 'Square', amp: function (n) { return n % 2 ? 4 / (Math.PI * n) : 0; } },
    triangle: { label: 'Triangle', amp: function (n) { return n % 2 ? (8 / (Math.PI * Math.PI * n * n)) * (((n - 1) / 2) % 2 ? -1 : 1) : 0; } },
    sawtooth: { label: 'Sawtooth', amp: function (n) { return (2 / (Math.PI * n)) * (n % 2 ? 1 : -1); } }
  };
  FIGS.harmonics = {
    panels: 2,
    state: { wave: 'square', n: 5 },
    controls: function (s, redraw) {
      return [
        choice('Waveform', Object.keys(SERIES).map(function (k) { return { v: k, label: SERIES[k].label }; }), s.wave, function (v) { s.wave = v; redraw(); }),
        slider('Harmonics up to', 1, 49, 1, s.n, function (v) { return 'n = ' + v; }, function (v) { s.n = v; redraw(); })
      ];
    },
    caption: function (s) {
      var used = 0;
      for (var k = 1; k <= s.n; k++) if (SERIES[s.wave].amp(k)) used++;
      return SERIES[s.wave].label + ' built from ' + used + ' sine' + (used === 1 ? '' : 's') + ' (left), and their levels (right). ' +
        (s.wave === 'triangle' ? 'Harmonics fall as 1/n², 12 dB per octave, so few are needed.' : 'Harmonics fall as 1/n, 6 dB per octave; the edges converge slowly and keep a 9 % overshoot.');
    },
    draw: function (P, s) {
      var p = P[0], ser = SERIES[s.wave];
      p.begin();
      var mid = p.y0 + p.h / 2, half = (p.h / 2 - 8) / 1.25, n = 900;
      var ideal = function (ph) {
        if (s.wave === 'square') return ph < 0.5 ? 1 : -1;
        if (s.wave === 'triangle') return ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4;
        return ph < 0.5 ? 2 * ph : 2 * ph - 2;
      };
      p.xGrid([0, 0.5, 1, 1.5, 2].map(function (cy) { return { x: p.x0 + (cy / 2) * p.w, label: cy === 2 ? '2 cycles' : String(cy) }; }));
      p.yGrid(ampTicks(p, mid, half, [1, 0, -1]));
      var xOf = function (i) { return p.x0 + (i / (n - 1)) * p.w; };
      line(p, n, xOf, function (i) { var ph = ((i / (n - 1)) * 2) % 1; return mid - ideal(ph) * half; }, GRAY, 1.2);
      line(p, n, xOf, function (i) {
        var t = (i / (n - 1)) * 2, v = 0;
        for (var k = 1; k <= s.n; k++) { var a = ser.amp(k); if (a) v += a * Math.sin(2 * Math.PI * k * t); }
        return mid - v * half;
      }, GREEN, 2);
      p.frame();

      var q = P[1], c = q.begin(), maxN = 49, minDb = -50;
      q.xGrid([1, 10, 20, 30, 40, 49].map(function (k) { return { x: q.x0 + ((k - 0.5) / maxN) * q.w, label: k === 1 ? 'n=1' : String(k) }; }));
      q.yGrid(dbTicks(q, minDb, 0, 10));
      var ref = Math.abs(ser.amp(1)), bw0 = Math.max(2, (q.w / maxN) * 0.55);
      for (var k = 1; k <= maxN; k++) {
        var a = Math.abs(ser.amp(k));
        if (!a) continue;
        var db = 20 * Math.log10(a / ref), x = q.x0 + ((k - 0.5) / maxN) * q.w, y = q.y0 + q.h * (-db / -minDb);
        c.fillStyle = k <= s.n ? GOLD : 'rgba(255,255,255,0.12)';
        c.fillRect(x - bw0 / 2, Math.min(q.y0 + q.h, y), bw0, Math.max(0, q.y0 + q.h - y));
      }
      q.frame();
      legend(q, [[GOLD, 'level of harmonic n, dB re fundamental']]);
    }
  };

  // Leakage: a tone between bins, with and without a window.
  var WIN_OPTS = Object.keys(dsp.WINDOWS).map(function (k) { return { v: k, label: dsp.WINDOWS[k].label }; });
  FIGS.leakage = {
    panels: 1,
    state: { win: 'rect', off: 0.5 },
    controls: function (s, redraw) {
      return [
        choice('Window', WIN_OPTS, s.win, function (v) { s.win = v; redraw(); }),
        slider('Tone position', 0, 50, 1, s.off * 100, function (v) { return 'bin 20 + ' + (v / 100).toFixed(2); }, function (v) { s.off = v / 100; redraw(); })
      ];
    },
    caption: function (s) {
      var g = -20 * Math.log10(dsp.makeWindow(s.win, 128).gainAt(s.off));
      return 'A 128-point FFT of a full-scale sine centred ' + s.off.toFixed(2) + ' bins past bin 20, ' + dsp.WINDOWS[s.win].label.toLowerCase() +
        ' window. The highest bin reads ' + (g < 0.005 ? '0.0' : '−' + g.toFixed(1)) + ' dB' + (s.off ? ' (scalloping loss)' : '') + '.' +
        (s.win === 'rect' && s.off > 0.1 ? ' Without a window the leakage reaches across the whole spectrum.' : '');
    },
    draw: function (P, s) {
      var p = P[0], c = p.begin(), N = 128, sp = new dsp.Spectrum(N, N, s.win);
      var x = new Float32Array(N), f = 20 + s.off;
      for (var i = 0; i < N; i++) x[i] = Math.sin((2 * Math.PI * f * i) / N);
      sp.process(x);
      var minDb = -140, bins = 64;
      p.xGrid([0, 10, 20, 30, 40, 50, 60].map(function (k) { return { x: p.x0 + (k / bins) * p.w, label: k === 0 ? 'bin 0' : String(k) }; }));
      p.yGrid(dbTicks(p, minDb, 0, 20));
      var yOf = function (db) { return p.y0 + p.h * Math.min(1, -Math.max(minDb, db) / -minDb); };
      line(p, bins + 1, function (k) { return p.x0 + (k / bins) * p.w; }, function (k) { return yOf(sp.db[k]); }, 'rgba(255,115,96,0.55)', 1);
      c.fillStyle = CORAL;
      for (var k = 0; k <= bins; k++) {
        c.beginPath(); c.arc(p.x0 + (k / bins) * p.w, yOf(sp.db[k]), 2.6, 0, 2 * Math.PI); c.fill();
      }
      c.strokeStyle = 'rgba(255,209,102,0.7)';
      c.setLineDash([4, 4]);
      c.beginPath();
      var fx = Math.round(p.x0 + (f / bins) * p.w) + 0.5;
      c.moveTo(fx, p.y0); c.lineTo(fx, p.y0 + p.h);
      c.stroke();
      c.setLineDash([]);
      p.frame();
      legend(p, [[CORAL, 'bin levels'], [GOLD, 'true tone frequency']]);
    }
  };

  // Windows: shape in time, response in frequency.
  FIGS.windows = {
    panels: 2,
    state: { win: 'hann' },
    controls: function (s, redraw) {
      return [choice('Window', WIN_OPTS, s.win, function (v) { s.win = v; redraw(); })];
    },
    caption: function (s) {
      var w = dsp.makeWindow(s.win, 1024);
      return dsp.WINDOWS[s.win].label + ': coherent gain ' + w.cg.toFixed(3) + ', noise bandwidth ' + w.enbw.toFixed(2) + ' bins, scalloping loss ' +
        (-20 * Math.log10(w.gainAt(0.5))).toFixed(2) + ' dB. Left, the window over one frame; right, how a tone spreads into nearby bins.';
    },
    draw: function (P, s) {
      var p = P[0], N = 256, w = dsp.makeWindow(s.win, N), all = Object.keys(dsp.WINDOWS);
      p.begin();
      var top = p.y0 + 6, hh = p.h - 6;
      p.xGrid([0, 0.25, 0.5, 0.75, 1].map(function (t) { return { x: p.x0 + t * p.w, label: t === 0 ? 'start' : t === 1 ? 'end' : t === 0.5 ? 'middle' : undefined }; }));
      p.yGrid([1, 0.5, 0].map(function (v) { return { y: top + hh * (1 - v), label: String(v) }; }));
      all.forEach(function (k) {
        if (k === s.win) return;
        var ww = dsp.makeWindow(k, N).w;
        line(p, N, function (i) { return p.x0 + (i / (N - 1)) * p.w; }, function (i) { return top + hh * (1 - Math.max(-0.05, ww[i])); }, 'rgba(255,255,255,0.12)', 1);
      });
      line(p, N, function (i) { return p.x0 + (i / (N - 1)) * p.w; }, function (i) { return top + hh * (1 - w.w[i]); }, VIOLET, 2.2);
      p.frame();

      var q = P[1], wq = dsp.makeWindow(s.win, 64), span = 10, n = 401, minDb = -120;
      q.begin();
      q.xGrid([-10, -5, 0, 5, 10].map(function (b) { return { x: q.x0 + ((b + span) / (2 * span)) * q.w, label: b === 0 ? '0' : (b > 0 ? '+' : '') + b + ' bins' }; }));
      q.yGrid(dbTicks(q, minDb, 0, 20));
      var resp = new Float32Array(n);
      for (var i = 0; i < n; i++) resp[i] = 20 * Math.log10(wq.gainAt(-span + (2 * span * i) / (n - 1)));
      line(q, n, function (i) { return q.x0 + (i / (n - 1)) * q.w; }, function (i) { return q.y0 + q.h * Math.min(1, -Math.max(minDb, resp[i]) / -minDb); }, GOLD, 1.8);
      q.frame();
      legend(q, [[GOLD, 'response, dB']]);
    }
  };

  // ------------------------------------------------------------- builder

  /** A figure as a TACO, ready for bw.mount. */
  function figure(name) {
    var def = FIGS[name];
    if (!def) return { t: 'p', a: { class: 'was_muted' }, c: 'Unknown figure: ' + name };
    var s = Object.assign({}, def.state), views = [], capId = 'was_fcap_' + (++uid);
    function redraw() {
      if (!views.length) return;
      def.draw(views, s);
      bw.patch(capId, def.caption(s));
    }
    var canvases = [];
    for (var i = 0; i < def.panels; i++) canvases.push({ t: 'canvas', a: { class: 'was_fig_cv', role: 'img', 'aria-label': name + ' figure' } });
    return {
      t: 'figure', a: { class: 'was_fig' },
      o: {
        mounted: function (el) {
          views = Array.prototype.map.call(el.getElementsByTagName('canvas'), function (cv) { return new plots.Plot(cv); });
          if (root.ResizeObserver) {
            el._ro = new root.ResizeObserver(function () { views.forEach(function (v) { v.resize(); }); def.draw(views, s); });
            views.forEach(function (v) { el._ro.observe(v.canvas); });
          }
          redraw();
        },
        unmount: function (el) { if (el._ro) el._ro.disconnect(); }
      },
      c: [
        { t: 'div', a: { class: 'was_fig_panels was_fig_n' + def.panels }, c: canvases },
        { t: 'div', a: { class: 'was_fig_ctl' }, c: def.controls(s, redraw) },
        { t: 'figcaption', a: { id: capId }, c: def.caption(s) }
      ]
    };
  }

  WAS.figures = { figure: figure, names: Object.keys(FIGS) };
})(this);
