/* WebAudioSpectrum: parts shared by every page (loaded at the end of <body>).
 * Mounts the light/dark switch into the top bar. The theme itself is set up by
 * js/styles.js in the <head>, before first paint.
 */
(function (root) {
  'use strict';
  var bw = root.bw;
  var WAS = (root.WAS = root.WAS || {});

  var ICON_THEME = { t: 'svg', a: { viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': 'true' },
    c: [{ t: 'circle', a: { cx: 12, cy: 12, r: 9, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 } }, { t: 'path', a: { d: 'M12 3a9 9 0 0 1 0 18z', fill: 'currentColor' } }] };

  function themeButton() {
    return { t: 'button', a: { type: 'button', class: 'was_icon_btn', title: 'Light or dark', 'aria-label': 'Switch light or dark theme',
      onclick: function () {
        bw.toggleThemeMode();
        var dark = bw.hasClass(root.document.documentElement, 'bw_theme_alt');
        try { root.localStorage.setItem('was-theme', dark ? 'dark' : 'light'); } catch (e) { /* storage blocked */ }
      } }, c: ICON_THEME };
  }

  if (bw.el('was_theme_slot')) bw.mount('#was_theme_slot', themeButton());
  WAS.site = { themeButton: themeButton };
})(this);
