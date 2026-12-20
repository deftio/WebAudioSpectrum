/* WebAudioSpectrum: colormaps for the spectrogram and the spectrum fill.
 *
 * magma, inferno, viridis and plasma are perceptually uniform maps by Stéfan
 * van der Walt and Nathaniel Smith, released CC0 (public domain) with
 * matplotlib. Each is stored here as ten evenly spaced stops and interpolated
 * into a 256-entry lookup table, which is close to the originals. The others
 * are this project's own.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.WAS = root.WAS || {}).colormaps = api;
})(this, function () {
  'use strict';

  var MAPS = {
    magma: { label: 'Magma', stops: ['#000004', '#180f3d', '#440f76', '#721f81', '#9e2f7f', '#cd4071', '#f1605d', '#fd9668', '#feca8d', '#fcfdbf'] },
    inferno: { label: 'Inferno', stops: ['#000004', '#1b0c41', '#4a0c6b', '#781c6d', '#a52c60', '#cf4446', '#ed6925', '#fb9b06', '#f7d13d', '#fcffa4'] },
    viridis: { label: 'Viridis', stops: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'] },
    plasma: { label: 'Plasma', stops: ['#0d0887', '#46039f', '#7201a8', '#9c179e', '#bd3786', '#d8576b', '#ed7953', '#fb9f3a', '#fdca26', '#f0f921'] },
    phosphor: { label: 'Phosphor', stops: ['#000000', '#00140a', '#003d1a', '#00702c', '#14a83d', '#4dd65c', '#9ef08a', '#e6ffd9'] },
    ice: { label: 'Ice', stops: ['#000000', '#03101f', '#06284a', '#0b4a78', '#1475a3', '#2aa6c8', '#6fd3e3', '#c8f4f7'] },
    gray: { label: 'Grayscale', stops: ['#000000', '#ffffff'] }
  };

  function hexToRgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  var cache = {};

  /** 256 RGBA entries (Uint8ClampedArray of 1024) for map `name`. */
  function lut(name) {
    if (!MAPS[name]) name = 'magma';
    if (cache[name]) return cache[name];
    var stops = MAPS[name].stops.map(hexToRgb);
    var out = new Uint8ClampedArray(256 * 4);
    var segs = stops.length - 1;
    for (var i = 0; i < 256; i++) {
      var t = (i / 255) * segs;
      var s = Math.min(segs - 1, Math.floor(t)), f = t - s;
      for (var c = 0; c < 3; c++) out[i * 4 + c] = Math.round(stops[s][c] + (stops[s + 1][c] - stops[s][c]) * f);
      out[i * 4 + 3] = 255;
    }
    cache[name] = out;
    return out;
  }

  /** CSS colour string at position t in [0, 1]. */
  function css(name, t, alpha) {
    var L = lut(name), i = Math.max(0, Math.min(255, Math.round(t * 255))) * 4;
    return alpha === undefined
      ? 'rgb(' + L[i] + ',' + L[i + 1] + ',' + L[i + 2] + ')'
      : 'rgba(' + L[i] + ',' + L[i + 1] + ',' + L[i + 2] + ',' + alpha + ')';
  }

  /** A CSS linear-gradient for swatches. */
  function cssGradient(name, dir) {
    var stops = (MAPS[name] || MAPS.magma).stops;
    return 'linear-gradient(' + (dir || '90deg') + ', ' + stops.join(', ') + ')';
  }

  return { MAPS: MAPS, lut: lut, css: css, cssGradient: cssGradient };
});
