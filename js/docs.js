/* WebAudioSpectrum: documentation pages. Renders docs/<page>.md with quikdown,
 * turns ```figure name``` fences into live figures (js/figures.js), builds the
 * table of contents from the headings and highlights the section in view.
 * The Markdown file is named after the page: primer.html -> docs/primer.md.
 * Depends on bw, quikdown, WAS.figures.
 */
(function (root) {
  'use strict';
  var bw = root.bw, WAS = root.WAS, doc = root.document;
  var page = (root.location.pathname.split('/').pop() || 'primer.html').replace(/\.html?$/, '') || 'primer';
  var src = 'docs/' + page + '.md';
  var GITHUB = 'https://github.com/deftio/WebAudioSpectrum/blob/main/' + src;

  function render(md) {
    md = md.replace(/^# .*\n+/, ''); // the page head carries the title
    var figs = [];
    var html = root.quikdown(md, {
      inline_styles: false,
      heading_ids: true,
      allow_unsafe_html: ['kbd'],
      fence_plugin: {
        render: function (content, lang) {
          if (lang !== 'figure') return undefined;
          figs.push(content.trim());
          return '<div class="was_fig_slot" id="was_fig_' + (figs.length - 1) + '"></div>';
        }
      }
    });
    bw.mount('#was_doc', { t: 'div', c: [
      bw.raw(html),
      { t: 'p', a: { class: 'was_doc_edit' }, c: ['Found a mistake? ', { t: 'a', a: { href: GITHUB }, c: 'This page on GitHub' }, ' takes issues and pull requests.'] }
    ] });
    figs.forEach(function (name, i) { bw.mount('#was_fig_' + i, WAS.figures.figure(name)); });
    toc();
    if (root.location.hash) {
      var target = bw.el(decodeURIComponent(root.location.hash.slice(1)));
      if (target) target.scrollIntoView();
    }
  }

  function toc() {
    var heads = bw.$('#was_doc h2, #was_doc h3');
    bw.mount('#was_toc', { t: 'nav', a: { 'aria-label': 'On this page' }, c: [
      { t: 'span', a: { class: 'was_label' }, c: 'On this page' },
      { t: 'ul', c: heads.map(function (h) {
        return { t: 'li', a: { class: h.tagName === 'H3' ? 'was_toc_sub' : '' }, c: { t: 'a', a: { href: '#' + h.id, id: 'was_toc_' + h.id }, c: h.textContent } };
      }) }
    ] });
    if (!root.IntersectionObserver) return;
    var current = null;
    var io = new root.IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (current) bw.removeClass('was_toc_' + current, 'was_active');
        current = e.target.id;
        bw.addClass('was_toc_' + current, 'was_active');
      });
    }, { rootMargin: '-60px 0px -70% 0px' });
    heads.forEach(function (h) { io.observe(h); });
  }

  function failed(err) {
    var local = root.location.protocol === 'file:';
    bw.mount('#was_doc', { t: 'div', a: { class: 'was_note' }, c: [
      { t: 'p', c: { t: 'strong', c: 'This page could not load its text.' } },
      { t: 'p', c: local
        ? 'Browsers do not let a page opened from disk read other files. Serve the folder instead (python3 -m http.server 8000) and open http://localhost:8000/' + page + '.html.'
        : 'The request for ' + src + ' failed (' + (err && err.message ? err.message : err) + ').' },
      { t: 'p', c: ['You can also read it ', { t: 'a', a: { href: GITHUB }, c: 'on GitHub' }, '.'] }
    ] });
  }

  function start() {
    root.fetch(src).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(render).catch(failed);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start);
  else start();
})(this);
