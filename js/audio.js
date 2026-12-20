/* WebAudioSpectrum: audio engine.
 *
 * One AudioContext, three kinds of source, two analysers:
 *
 *   source -> input gain -> analyser (FFT input, size = FFT size)
 *                        -> scope analyser (fixed 8192 samples)
 *                        -> monitor gain -> speakers (test signal and files only)
 *
 * The analysers are used only as sample taps (getFloatTimeDomainData); all the
 * spectral processing is done in dsp.js. The microphone is opened with the
 * browser's voice processing (echo cancellation, noise suppression, automatic
 * gain) turned off, so the analyser sees the signal as the hardware gives it.
 */
(function (root) {
  'use strict';

  var SCOPE_SIZE = 8192;
  var SWEEP_SECONDS = 8;

  function Engine() {
    this.ctx = null;
    this.kind = null; // 'mic' | 'tone' | 'file' | null
    this.nodes = [];
    this.stream = null;
    this.media = null;
    this.mediaUrl = null;
    this.tone = { type: 'sine', freq: 440, level: 0.5 };
    this.monitor = false;
    this.fftSize = 4096;
  }

  Engine.prototype.ensure = function () {
    if (this.ctx) return this.ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) throw new Error('This browser has no Web Audio API.');
    var ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
    this.input = ctx.createGain();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = this.fftSize;
    this.analyser.smoothingTimeConstant = 0;
    this.scope = ctx.createAnalyser();
    this.scope.fftSize = SCOPE_SIZE;
    this.scope.smoothingTimeConstant = 0;
    this.monitorGain = ctx.createGain();
    this.monitorGain.gain.value = 0;
    this.input.connect(this.analyser);
    this.input.connect(this.scope);
    this.input.connect(this.monitorGain);
    this.monitorGain.connect(ctx.destination);
    this.timeBuf = new Float32Array(this.fftSize);
    this.scopeBuf = new Float32Array(SCOPE_SIZE);
    return ctx;
  };

  Object.defineProperty(Engine.prototype, 'sampleRate', {
    get: function () { return this.ctx ? this.ctx.sampleRate : 48000; }
  });

  Object.defineProperty(Engine.prototype, 'running', {
    get: function () { return !!this.kind; }
  });

  Engine.prototype.setFftSize = function (n) {
    this.fftSize = n;
    if (this.analyser) {
      this.analyser.fftSize = n;
      this.timeBuf = new Float32Array(n);
    }
  };

  Engine.prototype.setMonitor = function (on) {
    this.monitor = !!on;
    if (!this.monitorGain) return;
    var allow = this.monitor && this.kind !== 'mic'; // never route the mic to the speakers
    this.monitorGain.gain.setTargetAtTime(allow ? 1 : 0, this.ctx.currentTime, 0.015);
  };

  /** Copy the newest samples into the engine's buffers. */
  Engine.prototype.read = function () {
    this.analyser.getFloatTimeDomainData(this.timeBuf);
    this.scope.getFloatTimeDomainData(this.scopeBuf);
  };

  Engine.prototype.stop = function () {
    this.nodes.forEach(function (n) {
      try { if (n.stop) n.stop(); } catch (e) { /* already stopped */ }
      try { n.disconnect(); } catch (e) { /* not connected */ }
    });
    this.nodes = [];
    if (this.stream) {
      this.stream.getTracks().forEach(function (t) { t.stop(); });
      this.stream = null;
    }
    if (this.media) {
      this.media.pause();
      this.media.removeAttribute('src');
      this.media = null;
    }
    if (this.mediaUrl) {
      URL.revokeObjectURL(this.mediaUrl);
      this.mediaUrl = null;
    }
    this.toneNodes = null;
    this.kind = null;
    if (this.monitorGain) this.monitorGain.gain.value = 0;
  };

  Engine.prototype.resume = function () {
    var ctx = this.ensure();
    return ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
  };

  // ------------------------------------------------------------ microphone

  Engine.prototype.startMic = function (deviceId) {
    var self = this;
    if (!root.navigator.mediaDevices || !root.navigator.mediaDevices.getUserMedia) {
      return Promise.reject(Object.assign(new Error('Microphone input needs a secure page (https or localhost).'), { name: 'InsecureContext' }));
    }
    this.stop();
    return this.resume().then(function () {
      var audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
      if (deviceId) audio.deviceId = { exact: deviceId };
      return root.navigator.mediaDevices.getUserMedia({ audio: audio });
    }).then(function (stream) {
      self.stop();
      self.stream = stream;
      var src = self.ctx.createMediaStreamSource(stream);
      src.connect(self.input);
      self.nodes.push(src);
      self.kind = 'mic';
      self.setMonitor(self.monitor);
      var track = stream.getAudioTracks()[0];
      return { label: track ? track.label : 'Microphone', deviceId: track && track.getSettings ? track.getSettings().deviceId : '' };
    });
  };

  Engine.prototype.listInputs = function () {
    var md = root.navigator.mediaDevices;
    if (!md || !md.enumerateDevices) return Promise.resolve([]);
    return md.enumerateDevices().then(function (list) {
      return list.filter(function (d) { return d.kind === 'audioinput' && d.deviceId; });
    });
  };

  // ----------------------------------------------------------- test signal

  function noiseBuffer(ctx, pink) {
    var len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, peak = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      if (pink) {
        // Paul Kellet's pink filter (-3 dB/octave), public domain.
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
      } else {
        d[i] = w;
      }
      peak = Math.max(peak, Math.abs(d[i]));
    }
    for (i = 0; i < len; i++) d[i] /= peak;
    return buf;
  }

  /** opts: { type: sine|square|triangle|sawtooth|sweep|white|pink, freq, level } */
  Engine.prototype.startTone = function (opts) {
    var self = this;
    Object.assign(this.tone, opts || {});
    return this.resume().then(function () {
      self.stop();
      var ctx = self.ctx, t = self.tone, gain = ctx.createGain(), src;
      gain.gain.value = t.level;
      if (t.type === 'white' || t.type === 'pink') {
        src = ctx.createBufferSource();
        src.buffer = noiseBuffer(ctx, t.type === 'pink');
        src.loop = true;
      } else {
        src = ctx.createOscillator();
        src.type = t.type === 'sweep' ? 'sine' : t.type;
        src.frequency.value = t.freq;
      }
      src.connect(gain);
      gain.connect(self.input);
      src.start();
      self.nodes.push(src, gain);
      self.toneNodes = { src: src, gain: gain, sweepUntil: 0 };
      self.kind = 'tone';
      if (t.type === 'sweep') self.tick();
      self.setMonitor(self.monitor);
    });
  };

  /** Keep a log sweep (20 Hz to 20 kHz or Nyquist) scheduled ahead. */
  Engine.prototype.tick = function () {
    var tn = this.toneNodes;
    if (!tn || this.tone.type !== 'sweep') return;
    var ctx = this.ctx, f = tn.src.frequency, hi = Math.min(20000, ctx.sampleRate / 2 * 0.95);
    if (!tn.sweepUntil) tn.sweepUntil = ctx.currentTime + 0.05;
    while (tn.sweepUntil < ctx.currentTime + SWEEP_SECONDS * 2) {
      f.setValueAtTime(20, tn.sweepUntil);
      f.exponentialRampToValueAtTime(hi, tn.sweepUntil + SWEEP_SECONDS);
      tn.sweepUntil += SWEEP_SECONDS;
    }
  };

  Engine.prototype.setToneFreq = function (hz) {
    this.tone.freq = hz;
    var tn = this.toneNodes;
    if (tn && tn.src.frequency && this.tone.type !== 'sweep') tn.src.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.01);
  };

  Engine.prototype.setToneLevel = function (level) {
    this.tone.level = level;
    var tn = this.toneNodes;
    if (tn) tn.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.01);
  };

  // ------------------------------------------------------------------ file

  Engine.prototype.startFile = function (file) {
    var self = this;
    return this.resume().then(function () {
      self.stop();
      var el = new root.Audio();
      el.loop = true;
      el.crossOrigin = 'anonymous';
      self.mediaUrl = URL.createObjectURL(file);
      el.src = self.mediaUrl;
      self.media = el;
      var src = self.ctx.createMediaElementSource(el);
      src.connect(self.input);
      self.nodes.push(src);
      self.kind = 'file';
      self.setMonitor(self.monitor);
      return el.play();
    });
  };

  (root.WAS = root.WAS || {}).Engine = Engine;
})(this);
