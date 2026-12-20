/* WebAudioSpectrum: the application. Builds the instrument panel with
 * bitwrench (TACO objects, handlers in `a`, targeted updates with patch and
 * toggleClass), runs the render loop, and keeps settings in localStorage.
 * Depends on bw (bitwrench), WAS.dsp, WAS.colormaps, WAS.plots, WAS.Engine.
 */
(function (root) {
  'use strict';
  var bw = root.bw, WAS = root.WAS, dsp = WAS.dsp, cmaps = WAS.colormaps, plots = WAS.plots;
  var VERSION = '1.0.1';

  // -------------------------------------------------------------- settings

  var FFT_SIZES = [1024, 2048, 4096, 8192, 16384, 32768];
  var AVERAGING = { off: 0, low: 0.5, med: 0.8, high: 0.93 };
  var RANGES = [60, 80, 100, 120, 140];
  var SPANS = [2, 5, 10, 20, 50, 100];
  var TONES = [
    { v: 'sine', label: 'Sine' }, { v: 'square', label: 'Square' }, { v: 'triangle', label: 'Triangle' },
    { v: 'sawtooth', label: 'Saw' }, { v: 'sweep', label: 'Sweep' },
    { v: 'white', label: 'White' }, { v: 'pink', label: 'Pink' }
  ];

  var DEFAULTS = {
    source: 'mic', scale: 'log', window: 'hann', fft: 4096, avg: 'low', range: 100, cmap: 'magma',
    style: 'line', hold: false, scope: true, scopeScale: 'linear', scopeSpan: 20,
    toneType: 'sine', toneFreq: 440, toneDb: -6, listenTone: false, listenFile: true, micId: ''
  };
  var VALID = {
    source: ['mic', 'tone', 'file'], scale: ['lin', 'log'], window: Object.keys(dsp.WINDOWS), fft: FFT_SIZES,
    avg: Object.keys(AVERAGING), range: RANGES, cmap: Object.keys(cmaps.MAPS), style: ['line', 'bands'],
    scopeScale: ['linear', 'mulaw', 'db'], scopeSpan: SPANS, toneType: TONES.map(function (t) { return t.v; })
  };

  function loadSettings() {
    var s = Object.assign({}, DEFAULTS), saved = {};
    try { saved = JSON.parse(root.localStorage.getItem('was-settings') || '{}') || {}; } catch (e) { saved = {}; }
    Object.keys(DEFAULTS).forEach(function (k) {
      if (!(k in saved)) return;
      var v = saved[k];
      if (VALID[k] ? VALID[k].indexOf(v) >= 0 : typeof v === typeof DEFAULTS[k]) s[k] = v;
    });
    // Links (from the Primer, or shared) can set any setting: ?source=tone&toneType=square
    try {
      new root.URLSearchParams(root.location.search).forEach(function (raw, k) {
        if (!(k in DEFAULTS)) return;
        var d = DEFAULTS[k], v = typeof d === 'number' ? +raw : typeof d === 'boolean' ? raw === '1' || raw === 'true' : raw;
        if (VALID[k] ? VALID[k].indexOf(v) >= 0 : typeof d !== 'number' || isFinite(v)) s[k] = v;
      });
    } catch (e) { /* no URL API */ }
    s.toneFreq = isFinite(s.toneFreq) ? Math.max(20, Math.min(20000, +s.toneFreq)) : DEFAULTS.toneFreq;
    s.toneDb = isFinite(s.toneDb) ? Math.max(-60, Math.min(0, Math.round(+s.toneDb))) : DEFAULTS.toneDb;
    return s;
  }

  var S = loadSettings();
  function save() {
    try { root.localStorage.setItem('was-settings', JSON.stringify(S)); } catch (e) { /* storage blocked */ }
  }

  // ----------------------------------------------------------------- state

  var engine = new WAS.Engine();
  engine.setFftSize(S.fft);
  engine.tone = { type: S.toneType, freq: S.toneFreq, level: Math.pow(10, S.toneDb / 20) };

  var views = null;      // { scope, spec, gram }
  var spec = null;       // dsp.Spectrum
  var axis = null, axisKey = '';
  var bands = null;      // { centers, levels }
  var frozen = false;
  var hover = null;      // { view, x, y }
  var rafId = 0, lastTs = 0, rowsPerSec = 60, lastReadout = 0;
  var pendingFile = null, fileName = '';

  function fs() { return engine.sampleRate; }

  function getAxis() {
    var key = S.scale + '|' + fs();
    if (key !== axisKey) {
      axis = new dsp.FreqAxis(S.scale, 20, fs() / 2);
      axisKey = key;
    }
    return axis;
  }

  function ensureSpec() {
    if (!spec || spec.N !== S.fft || spec.sampleRate !== fs()) {
      spec = new dsp.Spectrum(S.fft, fs(), S.window);
      spec.setAveraging(AVERAGING[S.avg]);
      bands = null;
      if (views) views.gram.clear();
    }
    return spec;
  }

  // ---------------------------------------------------------- UI helpers

  function idOf(name, v) { return 'was_' + name + '_' + String(v).replace(/[^a-z0-9]/gi, ''); }

  /** Segmented control: one button per option, the current one marked. */
  function seg(name, label, options, cur, onPick) {
    return {
      t: 'div', a: { class: 'was_seg', role: 'group', 'aria-label': label },
      c: options.map(function (o) {
        var on = o.v === cur;
        return {
          t: 'button',
          a: { type: 'button', id: idOf(name, o.v), class: on ? 'was_on' : '', 'aria-pressed': on,
            onclick: function () { setSeg(name, options, o.v); onPick(o.v); } },
          c: o.label
        };
      })
    };
  }

  function setSeg(name, options, v) {
    options.forEach(function (o) {
      bw.toggleClass(idOf(name, o.v), 'was_on', o.v === v);
      bw.patch(idOf(name, o.v), { 'aria-pressed': o.v === v });
    });
  }

  function select(id, label, options, cur, onChange) {
    return {
      t: 'select', a: { id: id, class: 'was_select', 'aria-label': label, onchange: function (e) { onChange(e.target.value); } },
      c: options.map(function (o) { return { t: 'option', a: { value: String(o.v), selected: String(o.v) === String(cur) }, c: o.label }; })
    };
  }

  function setSelect(id, v) { bw.el(id, function (el) { el.value = String(v); }); }

  function toggle(id, label, on, onClick) {
    return { t: 'button', a: { type: 'button', id: id, class: 'was_btn' + (on ? ' was_on' : ''), 'aria-pressed': on, onclick: onClick }, c: label };
  }

  function setToggle(id, on) {
    bw.toggleClass(id, 'was_on', on);
    bw.patch(id, { 'aria-pressed': on });
  }

  function group(label, content, id) {
    return { t: 'div', a: { class: 'was_group', id: id || null }, c: [{ t: 'span', a: { class: 'was_label' }, c: label }].concat(content) };
  }

  function status(text, isErr) {
    bw.patch('was_status', text);
    bw.toggleClass('was_status', 'was_err', !!isErr);
  }

  var ICON = {
    camera: { t: 'svg', a: { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      c: [{ t: 'path', a: { d: 'M4 8h3l2-3h6l2 3h3v11H4z' } }, { t: 'circle', a: { cx: 12, cy: 13, r: 3.5 } }] },
    expand: { t: 'svg', a: { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      c: [{ t: 'path', a: { d: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5' } }] },
    help: { t: 'svg', a: { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      c: [{ t: 'circle', a: { cx: 12, cy: 12, r: 9 } }, { t: 'path', a: { d: 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.2v.1' } }] }
  };

  // --------------------------------------------------------- source options

  function toneFreqFromSlider(x) { return 20 * Math.pow(1000, x / 1000); }
  function sliderFromToneFreq(f) { return Math.round(1000 * Math.log(f / 20) / Math.log(1000)); }
  function fmtToneFreq(f) { return f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 1 : 2) + ' kHz' : Math.round(f) + ' Hz'; }

  function srcOptions() {
    if (S.source === 'mic') {
      return [
        group('Input', [{ t: 'span', a: { id: 'was_micsel' }, c: select('was_mic', 'Input device', [{ v: '', label: 'Default input' }], '', pickMic) }], 'was_g_input'),
        { t: 'span', a: { id: 'was_vp', class: 'was_muted', style: 'font-size:13px' }, c: 'Voice processing is off: no echo cancellation, noise suppression or auto gain.' }
      ];
    }
    if (S.source === 'tone') {
      var fixedFreq = S.toneType === 'sweep' || S.toneType === 'white' || S.toneType === 'pink';
      return [
        group('Signal', [seg('tone', 'Test signal', TONES, S.toneType, pickTone)]),
        group('Freq', [
          { t: 'input', a: { type: 'range', class: 'was_range', min: 0, max: 1000, step: 1, value: sliderFromToneFreq(S.toneFreq), 'aria-label': 'Frequency',
            oninput: function (e) { S.toneFreq = toneFreqFromSlider(+e.target.value); bw.patch('was_tone_f', fmtToneFreq(S.toneFreq)); engine.setToneFreq(S.toneFreq); save(); } } },
          { t: 'span', a: { id: 'was_tone_f', class: 'was_num' }, c: fmtToneFreq(S.toneFreq) }
        ], 'was_tone_freq'),
        group('Level', [
          { t: 'input', a: { type: 'range', class: 'was_range', min: -60, max: 0, step: 1, value: S.toneDb, 'aria-label': 'Level in dBFS',
            oninput: function (e) { S.toneDb = +e.target.value; bw.patch('was_tone_l', S.toneDb + ' dBFS'); engine.setToneLevel(Math.pow(10, S.toneDb / 20)); save(); } } },
          { t: 'span', a: { id: 'was_tone_l', class: 'was_num' }, c: S.toneDb + ' dBFS' }
        ], 'was_g_level'),
        toggle('was_listen', 'Listen', S.listenTone, function () {
          S.listenTone = !S.listenTone; setToggle('was_listen', S.listenTone); engine.setMonitor(S.listenTone); save();
        })
      ].map(function (g) { if (fixedFreq && g.a && g.a.id === 'was_tone_freq') g.a.class += ' was_hidden'; return g; });
    }
    return [
      { t: 'button', a: { type: 'button', id: 'was_choose', class: 'was_btn', onclick: chooseFile }, c: 'Choose audio file…' },
      { t: 'span', a: { id: 'was_fname', class: 'was_muted', style: 'font-size:13px' }, c: fileName || 'or drop a file on the plots. It is played locally and never uploaded.' },
      toggle('was_listen', 'Listen', S.listenFile, function () {
        S.listenFile = !S.listenFile; setToggle('was_listen', S.listenFile); engine.setMonitor(S.listenFile); save();
      })
    ];
  }

  function refreshSrcOptions() {
    bw.mount('#was_srcopts', { t: 'div', a: { style: 'display:contents' }, c: srcOptions() });
    if (S.source === 'mic' && engine.kind === 'mic') fillMicList();
  }

  function fillMicList() {
    engine.listInputs().then(function (list) {
      if (!list.length || S.source !== 'mic') return;
      var cur = engine.stream && engine.stream.getAudioTracks()[0];
      var curId = cur && cur.getSettings ? cur.getSettings().deviceId : S.micId;
      var opts = [{ v: '', label: 'Default input' }].concat(list.map(function (d, i) { return { v: d.deviceId, label: d.label || 'Input ' + (i + 1) }; }));
      bw.mount('#was_micsel', select('was_mic', 'Input device', opts, S.micId ? curId : '', pickMic));
    });
  }

  function pickMic(id) {
    S.micId = id;
    save();
    if (engine.kind === 'mic') start('mic');
  }

  function pickTone(v) {
    S.toneType = v;
    save();
    bw.toggleClass('was_tone_freq', 'was_hidden', v === 'sweep' || v === 'white' || v === 'pink');
    if (engine.kind === 'tone') start('tone');
  }

  function chooseFile() {
    try { engine.resume(); } catch (e) { /* reported on start */ }
    bw.el('was_file', function (el) { el.value = ''; el.click(); });
  }

  // --------------------------------------------------------------- running

  function micError(err) {
    var n = err && err.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'Microphone access was blocked. Allow it from the address bar, or try the test signal.';
    if (n === 'NotFoundError') return 'No microphone was found. Try the test signal or an audio file.';
    if (n === 'NotReadableError') return 'The microphone is in use by another app, or the system blocked it.';
    if (n === 'InsecureContext') return err.message;
    return 'Could not open the microphone: ' + (err && err.message ? err.message : err);
  }

  function setSource(kind) {
    if (S.source !== kind) {
      S.source = kind;
      save();
      setSeg('src', SOURCES, kind);
      refreshSrcOptions();
    }
  }

  function start(kind) {
    kind = kind || S.source;
    setSource(kind);
    var p;
    try {
      if (kind === 'mic') {
        status('Waiting for microphone permission…');
        p = engine.startMic(S.micId).catch(function (err) {
          if (err && err.name === 'OverconstrainedError' && S.micId) { S.micId = ''; save(); return engine.startMic(''); }
          throw err;
        }).then(function (info) {
          status('Microphone: ' + info.label);
          fillMicList();
        });
      } else if (kind === 'tone') {
        p = engine.startTone({ type: S.toneType, freq: S.toneFreq, level: Math.pow(10, S.toneDb / 20) }).then(function () {
          status('Test signal: ' + TONES.filter(function (t) { return t.v === S.toneType; })[0].label + (S.listenTone ? '' : ' (silent; press Listen to hear it)'));
        });
      } else {
        if (!pendingFile) { chooseFile(); return; }
        p = engine.startFile(pendingFile).then(function () { status('Playing ' + fileName); });
      }
    } catch (err) {
      p = Promise.reject(err);
    }
    p.then(function () {
      engine.setMonitor(kind === 'tone' ? S.listenTone : kind === 'file' ? S.listenFile : false);
      onRunning();
    }).catch(function (err) {
      engine.stop();
      onStopped();
      status(kind === 'mic' ? micError(err) : 'Could not start: ' + (err && err.message ? err.message : err), true);
    });
  }

  function onRunning() {
    ensureSpec();
    frozen = false;
    lastTs = 0;
    bw.toggleClass('was_intro', 'was_hidden', true);
    bw.toggleClass('was_run', 'was_running', true);
    bw.patch('was_run_label', 'Stop');
    setToggle('was_freeze', false);
    bw.patch('was_ro_fs', (fs() / 1000).toFixed(fs() % 1000 ? 1 : 0) + ' kHz');
    bw.patch('was_ro_src', { mic: 'microphone', tone: 'test signal', file: fileName || 'audio file' }[engine.kind] || '');
    updateHeads();
    requestRender();
  }

  function onStopped() {
    frozen = false;
    setToggle('was_freeze', false);
    bw.toggleClass('was_run', 'was_running', false);
    bw.patch('was_run_label', 'Start');
    requestRender();
  }

  function stop() {
    engine.stop();
    onStopped();
    status('Stopped. The last frames stay on screen.');
  }

  function setFrozen(on) {
    if (!engine.running) return;
    frozen = on;
    lastTs = 0;
    setToggle('was_freeze', frozen);
    if (engine.media) { if (frozen) engine.media.pause(); else engine.media.play(); }
    requestRender();
  }

  function loadFile(file) {
    if (!file) return;
    pendingFile = file;
    fileName = file.name;
    setSource('file');
    bw.patch('was_fname', fileName);
    start('file');
  }

  // -------------------------------------------------------------- settings

  function updateHeads() {
    var w = dsp.WINDOWS[S.window].label, n = S.fft;
    bw.patch('was_h_spec', [S.scale === 'log' ? 'log' : 'linear', w, n + '-pt', S.style === 'bands' ? '1/3 octave' : null, 'avg ' + S.avg].filter(Boolean).join(' · '));
    bw.patch('was_h_gram', cmaps.MAPS[S.cmap].label + ' · ' + S.range + ' dB range');
    bw.patch('was_h_scope', { linear: 'linear', mulaw: 'μ-law', db: 'dB' }[S.scopeScale] + ' · ' + S.scopeSpan + ' ms');
    var binHz = fs() / n, win = dsp.makeWindow(S.window, 64);
    bw.patch('was_ro_res', binHz.toFixed(binHz < 10 ? 2 : 1) + ' Hz');
    bw.patch('was_ro_res2', Math.round((n / fs()) * 1000) + ' ms window · ENBW ' + (win.enbw * binHz).toFixed(1) + ' Hz');
  }

  function changed() { save(); updateHeads(); requestRender(); }

  var actions = {
    scale: function (v) { S.scale = v; changed(); },
    window: function (v) { S.window = v; if (spec) spec.setWindow(v); changed(); },
    fft: function (v) { S.fft = +v; engine.setFftSize(S.fft); ensureSpec(); changed(); },
    avg: function (v) { S.avg = v; if (spec) spec.setAveraging(AVERAGING[v]); changed(); },
    range: function (v) { S.range = +v; changed(); },
    cmap: function (v) { S.cmap = v; bw.patch('was_swatch', { style: 'background:' + cmaps.cssGradient(v) }); changed(); },
    style: function (v) { S.style = v; changed(); },
    scopeScale: function (v) { S.scopeScale = v; changed(); },
    scopeSpan: function (v) { S.scopeSpan = +v; changed(); },
    hold: function () { S.hold = !S.hold; setToggle('was_hold', S.hold); changed(); },
    scope: function () {
      S.scope = !S.scope;
      setToggle('was_scope', S.scope);
      bw.toggleClass('was_plot_scope', 'was_hidden', !S.scope);
      bw.toggleClass('was_scopeopts', 'was_hidden', !S.scope);
      changed();
    }
  };

  function cycle(list, cur) { return list[(list.indexOf(cur) + 1) % list.length]; }

  var SOURCES = [{ v: 'mic', label: 'Microphone' }, { v: 'tone', label: 'Test signal' }, { v: 'file', label: 'Audio file' }];
  var SCALE_OPTS = [{ v: 'lin', label: 'Lin' }, { v: 'log', label: 'Log' }];
  var AVG_OPTS = [{ v: 'off', label: 'Off' }, { v: 'low', label: 'Low' }, { v: 'med', label: 'Med' }, { v: 'high', label: 'High' }];
  var STYLE_OPTS = [{ v: 'line', label: 'Line' }, { v: 'bands', label: '1/3 oct' }];
  var SCOPE_OPTS = [{ v: 'linear', label: 'Linear' }, { v: 'mulaw', label: 'μ-law' }, { v: 'db', label: 'dB' }];

  // ---------------------------------------------------------------- render

  function requestRender() {
    if (!rafId) rafId = root.requestAnimationFrame(frame);
  }

  function frame(ts) {
    rafId = 0;
    if (!views) return;
    var dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;
    var live = engine.running && !frozen;
    var ax = getAxis(), minDb = -S.range, maxDb = 0;

    if (live) {
      engine.tick();
      engine.read();
      ensureSpec().process(engine.timeBuf);
      if (dt > 0) rowsPerSec = rowsPerSec * 0.95 + (1 / dt) * 0.05;
      if (S.style === 'bands') {
        if (!bands || bands.fs !== fs() || bands.N !== spec.N) {
          var centers = dsp.thirdOctaveCenters(20, Math.min(20000, fs() / 2));
          bands = { fs: fs(), N: spec.N, centers: centers, levels: new Float32Array(centers.length) };
        }
        dsp.bandLevels(spec, bands.centers, bands.levels);
      }
      views.gram.push({ axis: ax, spec: spec, minDb: minDb, maxDb: maxDb, cmap: S.cmap });
      if (ts - lastReadout > 110) { lastReadout = ts; readouts(); }
    }

    var hv = function (name) { return hover && hover.view === name ? hover : null; };
    if (S.scope) {
      views.scope.draw({ buf: spec ? engine.scopeBuf : null, sampleRate: fs(), spanMs: S.scopeSpan, scale: S.scopeScale, hover: hv('scope'), frozen: frozen });
    }
    views.spec.draw({ axis: ax, spec: spec, minDb: minDb, maxDb: maxDb, style: S.style, cmap: S.cmap, peakHold: S.hold,
      advance: live, dt: dt, hover: hv('spec'), frozen: frozen, bands: S.style === 'bands' ? bands : null });
    views.gram.draw({ axis: ax, spec: spec, minDb: minDb, maxDb: maxDb, cmap: S.cmap, rowsPerSec: rowsPerSec, hover: hv('gram'), frozen: frozen });

    if (live) requestRender();
  }

  function readouts() {
    var ny = fs() / 2;
    var pk = spec.peak(20, Math.min(20000, ny), -S.range + 3);
    if (pk) {
      bw.patch('was_ro_peak', plots.fmtFreq(pk.freq));
      bw.patch('was_ro_peak2', pk.db.toFixed(1) + ' dBFS');
      var n = dsp.freqToNote(pk.freq);
      bw.patch('was_ro_note', n ? n.name : '—');
      bw.patch('was_ro_cents', n ? (n.cents >= 0 ? '+' : '') + n.cents + ' cents' + (Math.abs(n.cents) <= 5 ? ' · in tune' : '') : '');
    } else {
      bw.patch('was_ro_peak', '—');
      bw.patch('was_ro_peak2', 'below range');
      bw.patch('was_ro_note', '—');
      bw.patch('was_ro_cents', '');
    }
    var lv = dsp.levels(engine.scopeBuf);
    var pct = function (db) { return Math.max(0, Math.min(100, ((db + 60) / 60) * 100)).toFixed(1) + '%'; };
    bw.patch('was_ro_rms', lv.rmsDb > -199 ? lv.rmsDb.toFixed(1) + ' dBFS' : '−∞ dBFS');
    bw.patch('was_meter_fill', { style: 'width:' + pct(lv.rmsDb) });
    bw.patch('was_meter_peak', { style: 'left:' + pct(lv.peakDb) });
    bw.patch('was_ro_pk', 'peak ' + (lv.peakDb > -199 ? lv.peakDb.toFixed(1) : '−∞') + ' dBFS' + (lv.peak >= 0.999 ? ' · CLIP' : ''));
  }

  // ------------------------------------------------------------ snapshot

  function snapshot() {
    if (!views) return;
    var list = [views.scope, views.spec, views.gram].filter(function (v) { return v.canvas.offsetParent !== null; });
    var dpr = views.spec.dpr, head = Math.round(30 * dpr), W = views.spec.canvas.width;
    var H = head + list.reduce(function (a, v) { return a + v.canvas.height + Math.round(6 * dpr); }, 0);
    var out = root.document.createElement('canvas');
    out.width = W; out.height = H;
    var c = out.getContext('2d');
    c.fillStyle = '#07080c';
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(240,240,248,0.85)';
    c.font = Math.round(12 * dpr) + 'px ui-monospace, Menlo, Consolas, monospace';
    c.textBaseline = 'middle';
    var now = new Date();
    c.fillText('WebAudioSpectrum · ' + now.toLocaleString() + ' · ' + (fs() / 1000) + ' kHz · ' + S.fft + '-pt ' + dsp.WINDOWS[S.window].label +
      (fileName && engine.kind === 'file' ? ' · ' + fileName : ''), Math.round(10 * dpr), head / 2);
    var y = head;
    list.forEach(function (v) { c.drawImage(v.canvas, 0, y); y += v.canvas.height + Math.round(6 * dpr); });
    out.toBlob(function (blob) {
      var a = root.document.createElement('a');
      var stamp = now.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
      a.href = URL.createObjectURL(blob);
      a.download = 'spectrum-' + stamp + '.png';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    });
  }

  function fullscreen() {
    var el = bw.el('was_plots');
    if (!el) return;
    if (root.document.fullscreenElement) root.document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
  }

  // --------------------------------------------------------------- layout

  function plotHead(title, id, units) {
    return { t: 'div', a: { class: 'was_plot_head', id: id + '_head' }, c: [title, { t: 'span', a: { id: id } }, { t: 'em', c: units }] };
  }

  function canvas(id, name, label) {
    function at(e) {
      var r = e.target.getBoundingClientRect();
      return { view: name, x: e.clientX - r.left, y: e.clientY - r.top };
    }
    return {
      t: 'canvas',
      a: { id: id, role: 'img', 'aria-label': label,
        onpointermove: function (e) { hover = at(e); requestRender(); },
        onpointerdown: function (e) { hover = at(e); requestRender(); },
        onpointerleave: function () { hover = null; requestRender(); } }
    };
  }

  function readout(label, bigId, bigText, smallId, extra) {
    return { t: 'div', a: { class: 'was_ro', id: bigId + '_box' }, c: [
      { t: 'span', a: { class: 'was_label' }, c: label },
      { t: 'b', a: { id: bigId }, c: bigText },
      extra || null,
      { t: 'small', a: { id: smallId }, c: '\u00a0' }
    ] };
  }

  function panel() {
    return {
      t: 'section', a: { class: 'was_panel', 'aria-label': 'Spectrum analyzer',
        onpointerover: overHelp, onpointerleave: hideTip, onpointerdown: hideTip, onfocusin: focusHelp, onfocusout: hideTip },
      c: [
        { t: 'input', a: { type: 'file', id: 'was_file', accept: 'audio/*,video/*', class: 'was_hidden', 'aria-hidden': 'true', tabindex: -1,
          onchange: function (e) { loadFile(e.target.files && e.target.files[0]); } } },

        { t: 'div', a: { class: 'was_bar' }, c: [
          group('Source', [seg('src', 'Source', SOURCES, S.source, function (v) {
            S.source = v; save(); refreshSrcOptions();
            if (engine.running || v === 'file') start(v);
          })], 'was_g_src'),
          { t: 'button', a: { type: 'button', id: 'was_run', class: 'was_btn was_btn_primary',
            onclick: function () { if (engine.running) stop(); else start(); } },
            c: [{ t: 'span', a: { class: 'was_dot' } }, { t: 'span', a: { id: 'was_run_label' }, c: 'Start' }] },
          toggle('was_freeze', 'Freeze', false, function () { setFrozen(!frozen); }),
          { t: 'span', a: { id: 'was_status', class: 'was_status', role: 'status', 'aria-live': 'polite' }, c: 'Pick a source and press Start.' },
          { t: 'div', a: { class: 'was_group' }, c: [
            { t: 'button', a: { type: 'button', id: 'was_png', class: 'was_btn', onclick: snapshot }, c: [ICON.camera, 'PNG'] },
            { t: 'button', a: { type: 'button', id: 'was_fs', class: 'was_btn', 'aria-label': 'Full screen', onclick: fullscreen }, c: ICON.expand },
            { t: 'a', a: { id: 'was_help', class: 'was_btn', href: 'guide.html', 'aria-label': 'Guide to the analyzer' }, c: ICON.help }
          ] }
        ] },

        { t: 'div', a: { id: 'was_srcopts', class: 'was_bar was_bar_sub' }, c: { t: 'div', a: { style: 'display:contents' }, c: srcOptions() } },

        { t: 'div', a: { class: 'was_bar' }, c: [
          group('Freq', [seg('scale', 'Frequency scale', SCALE_OPTS, S.scale, actions.scale)], 'was_g_scale'),
          group('Window', [select('was_sel_window', 'Window', Object.keys(dsp.WINDOWS).map(function (k) { return { v: k, label: dsp.WINDOWS[k].label }; }), S.window, actions.window)], 'was_g_window'),
          group('FFT', [select('was_sel_fft', 'FFT size', FFT_SIZES.map(function (n) { return { v: n, label: String(n) }; }), S.fft, actions.fft)], 'was_g_fft'),
          group('Avg', [seg('avg', 'Averaging', AVG_OPTS, S.avg, actions.avg)], 'was_g_avg'),
          group('Range', [select('was_sel_range', 'Display range', RANGES.map(function (r) { return { v: r, label: r + ' dB' }; }), S.range, actions.range)], 'was_g_range'),
          group('Colors', [
            select('was_sel_cmap', 'Colormap', Object.keys(cmaps.MAPS).map(function (k) { return { v: k, label: cmaps.MAPS[k].label }; }), S.cmap, actions.cmap),
            { t: 'span', a: { id: 'was_swatch', class: 'was_swatch', style: 'background:' + cmaps.cssGradient(S.cmap) } }
          ], 'was_g_cmap'),
          group('View', [seg('style', 'Spectrum view', STYLE_OPTS, S.style, actions.style)], 'was_g_view'),
          toggle('was_hold', 'Peak hold', S.hold, actions.hold),
          toggle('was_scope', 'Scope', S.scope, actions.scope),
          group('Scope', [
            seg('scopeScale', 'Scope amplitude', SCOPE_OPTS, S.scopeScale, actions.scopeScale),
            select('was_sel_span', 'Scope time span', SPANS.map(function (m) { return { v: m, label: m + ' ms' }; }), S.scopeSpan, actions.scopeSpan)
          ], 'was_scopeopts')
        ] },

        { t: 'div', a: { class: 'was_readouts' }, c: [
          readout('Peak', 'was_ro_peak', '—', 'was_ro_peak2'),
          readout('Note', 'was_ro_note', '—', 'was_ro_cents'),
          readout('Level (RMS)', 'was_ro_rms', '—', 'was_ro_pk', { t: 'div', a: { class: 'was_meter', 'aria-hidden': 'true' }, c: [
            { t: 'div', a: { id: 'was_meter_fill', class: 'was_meter_fill' } }, { t: 'div', a: { id: 'was_meter_peak', class: 'was_meter_peak' } }] }),
          readout('Resolution', 'was_ro_res', '—', 'was_ro_res2'),
          readout('Sample rate', 'was_ro_fs', '—', 'was_ro_src')
        ] },

        { t: 'div', a: { id: 'was_plots', class: 'was_plots',
            ondragover: function (e) { e.preventDefault(); bw.addClass('was_plots', 'was_drop'); },
            ondragleave: function () { bw.removeClass('was_plots', 'was_drop'); },
            ondrop: function (e) { e.preventDefault(); bw.removeClass('was_plots', 'was_drop'); loadFile(e.dataTransfer.files && e.dataTransfer.files[0]); } },
          o: {
            mounted: function (el) {
              if (!root.ResizeObserver) return;
              el._ro = new root.ResizeObserver(function () {
                if (!views) return;
                [views.scope, views.spec, views.gram].forEach(function (v) { v.resize(); });
                requestRender();
              });
              Array.prototype.forEach.call(el.getElementsByTagName('canvas'), function (cv) { el._ro.observe(cv); });
            },
            unmount: function (el) { if (el._ro) el._ro.disconnect(); }
          },
          c: [
            { t: 'div', a: { id: 'was_plot_scope', class: 'was_plot' + (S.scope ? '' : ' was_hidden') }, c: [plotHead('Oscilloscope', 'was_h_scope', 'time in ms'), canvas('was_cv_scope', 'scope', 'Oscilloscope: the waveform over time')] },
            { t: 'div', a: { class: 'was_plot' }, c: [plotHead('Spectrum', 'was_h_spec', 'dBFS vs Hz'), canvas('was_cv_spec', 'spec', 'Frequency spectrum')] },
            { t: 'div', a: { class: 'was_plot' }, c: [plotHead('Spectrogram', 'was_h_gram', 'Hz vs time, newest at top'), canvas('was_cv_gram', 'gram', 'Spectrogram: frequency over time, newest at the top')] },
            { t: 'div', a: { id: 'was_intro', class: 'was_intro' }, c: { t: 'div', a: { class: 'was_intro_card' }, c: [
              { t: 'img', a: { src: 'img/logo.svg', width: 44, height: 44, alt: '' } },
              { t: 'h2', c: 'See what you hear' },
              { t: 'p', c: 'A real-time oscilloscope, spectrum analyser and spectrogram. Use your microphone, a built-in test signal, or an audio file.' },
              { t: 'div', a: { class: 'was_intro_actions' }, c: [
                { t: 'button', a: { type: 'button', class: 'was_btn' + (S.source === 'mic' ? ' was_btn_primary' : ''), onclick: function () { start('mic'); } }, c: 'Use microphone' },
                { t: 'button', a: { type: 'button', class: 'was_btn' + (S.source === 'tone' ? ' was_btn_primary' : ''), onclick: function () { start('tone'); } },
                  c: S.source === 'tone' && S.toneType !== 'sine' ? 'Play the ' + TONES.filter(function (t) { return t.v === S.toneType; })[0].label.toLowerCase() + (/white|pink/.test(S.toneType) ? ' noise' : '') : 'Play a test signal' },
                { t: 'button', a: { type: 'button', class: 'was_btn' + (S.source === 'file' ? ' was_btn_primary' : ''), onclick: function () { setSource('file'); chooseFile(); } }, c: 'Open an audio file' }
              ] },
              { t: 'small', c: 'Everything runs in your browser. Audio is never recorded or uploaded.' }
            ] } }
          ]
        }
      ]
    };
  }

  // ------------------------------------------------------------ hover help

  var HELP = {
    was_g_src: ['Source', 'Where the sound comes from: your microphone, a test signal made in the page, or an audio file. Nothing is recorded or uploaded.'],
    was_run: ['Start / Stop', 'Starts the chosen source. Stop releases the microphone and leaves the last frames on screen.', 'Enter'],
    was_freeze: ['Freeze', 'Holds the display (and pauses a file) so you can hover the plots and read values.', 'Space'],
    was_png: ['Save PNG', 'Saves the visible plots as one image, with the settings written along the top.', 'S'],
    was_fs: ['Full screen', 'The plots fill the screen. Esc to leave.', 'F'],
    was_help: ['Guide', 'Every control explained, and how the analyzer measures.'],
    was_g_input: ['Input device', 'Which microphone to use. The list fills in once the browser has permission.'],
    was_vp: ['Raw input', 'Browsers process microphones for calls: echo cancellation, noise suppression and automatic gain. All three change the spectrum, so they are turned off here.'],
    was_tone_sine: ['Sine', 'A single frequency: one peak at the set level. A sine at −6 dBFS reads −6.0 dBFS.'],
    was_tone_square: ['Square', 'Odd harmonics only (1, 3, 5 …), falling 6 dB per octave.'],
    was_tone_triangle: ['Triangle', 'Odd harmonics only, falling 12 dB per octave: much purer than a square.'],
    was_tone_sawtooth: ['Sawtooth', 'Every harmonic, falling 6 dB per octave.'],
    was_tone_sweep: ['Sweep', 'A sine gliding from 20 Hz to 20 kHz in 8 s, equal time per octave: a straight line on the log axis.'],
    was_tone_white: ['White noise', 'Equal power per hertz: flat per bin, rising 3 dB per octave in 1/3-octave bands.'],
    was_tone_pink: ['Pink noise', 'Equal power per octave: flat in 1/3-octave bands, the standard for tuning sound systems.'],
    was_tone_freq: ['Frequency', 'The test tone\'s frequency, 20 Hz to 20 kHz on a logarithmic slider.'],
    was_g_level: ['Level', 'Peak level of the test signal in dBFS. 0 dBFS is digital full scale.'],
    was_listen: ['Listen', 'Plays the test signal or file through your speakers. Turn the volume down first. The microphone is never played back.'],
    was_choose: ['Audio file', 'Any format your browser can decode. The file loops; you can also drop one on the plots.'],
    was_g_scale: ['Frequency axis', 'Log gives each octave equal width, as hearing does. Linear spaces harmonics evenly and shows the top octaves in detail.', 'L'],
    was_g_window: ['Window', 'Tapers each frame before the FFT to limit leakage. Hann for general use, Blackman-Harris for weak tones near strong ones, flat top for accurate levels, rectangular to see leakage.', 'W'],
    was_g_fft: ['FFT size', 'Samples per frame. Larger resolves closer frequencies and responds more slowly. See the Resolution readout.'],
    was_g_avg: ['Averaging', 'Smooths the spectrum over time by averaging power: about 25, 75 or 230 ms. Off shows every frame as it is.', 'A'],
    was_g_range: ['Range', 'How far below 0 dBFS the spectrum and spectrogram reach.'],
    was_g_cmap: ['Colormap', 'Colours for the spectrogram and the spectrum fill. Magma, inferno, viridis and plasma are perceptually uniform: equal dB steps look equal.', 'C'],
    was_g_view: ['View', 'Line: the level of every FFT bin. 1/3 oct: 31 third-octave bands, the real-time-analyser view where pink noise is flat.', 'B'],
    was_hold: ['Peak hold', 'Keeps the highest level at each frequency, falling back at 18 dB per second.', 'P'],
    was_scope: ['Oscilloscope', 'Shows or hides the waveform view.', 'O'],
    was_scopeopts: ['Scope settings', 'Amplitude scale (linear; μ-law, which shows quiet and loud parts together; or dB) and the time shown across the screen.'],
    was_ro_peak_box: ['Peak', 'Frequency and level of the strongest component, between bins and corrected for the window: accurate to about 0.1 dB.'],
    was_ro_note_box: ['Note', 'The equal-tempered note nearest the peak (A4 = 440 Hz), and how far off it is in cents (100 per semitone).'],
    was_ro_rms_box: ['Level', 'RMS level of the last 8192 samples in dBFS (a full-scale sine is −3 dBFS). The bar spans −60 to 0; the marker is the peak sample.'],
    was_ro_res_box: ['Resolution', 'Bin spacing (sample rate ÷ FFT size), how long each frame lasts, and the window\'s noise bandwidth.'],
    was_ro_fs_box: ['Sample rate', 'Set by your audio device. The spectrum reaches half of it (the Nyquist frequency).'],
    was_h_scope_head: ['Oscilloscope', 'The waveform, triggered on a rising zero crossing so steady tones stand still. Hover the plot to read time and amplitude.'],
    was_h_spec_head: ['Spectrum', 'Level of each frequency in dBFS. Hover the plot for frequency, note and level.'],
    was_h_gram_head: ['Spectrogram', 'The spectrum over time, newest at the top, brighter for louder. Hover the plot for frequency, time and level.']
  };

  var tip = { id: null, timer: 0, shown: false };

  function helpTarget(el) {
    for (var n = el; n && n !== root.document.body; n = n.parentNode) if (n.id && HELP[n.id]) return n;
    return null;
  }

  function showTip(el) {
    var h = HELP[el.id];
    bw.patch('was_tip', [
      { t: 'strong', c: h[0] },
      h[2] ? { t: 'kbd', c: h[2] } : null,
      { t: 'p', c: h[1] }
    ]);
    var r = el.getBoundingClientRect(), tw = Math.min(300, root.innerWidth - 16);
    var x = Math.max(8, Math.min(root.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2));
    var below = r.bottom + 120 < root.innerHeight;
    bw.patch('was_tip', { style: 'width:' + tw + 'px;left:' + x + 'px;' + (below ? 'top:' + (r.bottom + 8) : 'bottom:' + (root.innerHeight - r.top + 8)) + 'px' });
    bw.toggleClass('was_tip', 'was_tip_on', true);
    tip.shown = true;
  }

  function hideTip() {
    clearTimeout(tip.timer);
    tip.id = null;
    if (tip.shown) bw.toggleClass('was_tip', 'was_tip_on', false);
    tip.shown = false;
  }

  function overHelp(e) {
    if (e.pointerType === 'touch') return;
    var el = helpTarget(e.target);
    if (!el) { hideTip(); return; }
    if (el.id === tip.id) return;
    clearTimeout(tip.timer);
    tip.id = el.id;
    if (tip.shown) showTip(el); else tip.timer = setTimeout(function () { if (tip.id === el.id) showTip(el); }, 450);
  }

  function focusHelp(e) {
    var el = helpTarget(e.target);
    if (el && e.target.matches && e.target.matches(':focus-visible')) { tip.id = el.id; showTip(el); }
  }

  // ----------------------------------------------------------------- start

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    var k = e.key;
    var hit = true;
    // On a focused button, Space and Enter press that button; leave them to it.
    if ((k === ' ' || k === 'Enter') && (tag === 'BUTTON' || tag === 'A')) return;
    if (k === ' ') { if (engine.running) setFrozen(!frozen); else start(); }
    else if (k === 'Enter') { if (engine.running) stop(); else start(); }
    else if (k === 'l' || k === 'L') { var sc = cycle(['lin', 'log'], S.scale); setSeg('scale', SCALE_OPTS, sc); actions.scale(sc); }
    else if (k === 'w' || k === 'W') { var wn = cycle(Object.keys(dsp.WINDOWS), S.window); setSelect('was_sel_window', wn); actions.window(wn); }
    else if (k === 'c' || k === 'C') { var cm = cycle(Object.keys(cmaps.MAPS), S.cmap); setSelect('was_sel_cmap', cm); actions.cmap(cm); }
    else if (k === 'a' || k === 'A') { var av = cycle(Object.keys(AVERAGING), S.avg); setSeg('avg', AVG_OPTS, av); actions.avg(av); }
    else if (k === 'b' || k === 'B') { var st = cycle(['line', 'bands'], S.style); setSeg('style', STYLE_OPTS, st); actions.style(st); }
    else if (k === 'p' || k === 'P') actions.hold();
    else if (k === 'o' || k === 'O') actions.scope();
    else if (k === 'f' || k === 'F') fullscreen();
    else if (k === 's' || k === 'S') snapshot();
    else hit = false;
    if (hit) e.preventDefault();
  }

  function init() {
    bw.mount('#was_app', panel());
    bw.append(root.document.body, { t: 'div', a: { id: 'was_tip', class: 'was_tip', role: 'tooltip' } });
    views = {
      scope: new plots.ScopeView(bw.el('was_cv_scope')),
      spec: new plots.SpectrumView(bw.el('was_cv_spec')),
      gram: new plots.SpectrogramView(bw.el('was_cv_gram'))
    };
    bw.toggleClass('was_scopeopts', 'was_hidden', !S.scope);
    updateHeads();
    root.addEventListener('keydown', onKey);
    root.addEventListener('scroll', hideTip, { passive: true });
    root.document.addEventListener('fullscreenchange', function () {
      [views.scope, views.spec, views.gram].forEach(function (v) { v.resize(); });
      requestRender();
    });
    requestRender();
  }

  WAS.app = { version: VERSION, settings: S, engine: engine, start: start, stop: stop };
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', init);
  else init();
})(this);
