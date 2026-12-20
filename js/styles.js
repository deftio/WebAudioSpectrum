/* WebAudioSpectrum: theme and styles, as data.
 *
 * bitwrench derives the palettes from two seeds. Dark is the default (the page
 * carries class="bw_theme_alt" on <html>); a saved light choice is restored
 * before first paint. Page chrome follows the theme; the plots stay dark, as
 * an instrument's screen does.
 */
(function (root) {
  'use strict';
  var bw = root.bw;

  bw.loadStyles({
    primary: '#d9432f',
    secondary: '#7c3aed',
    alternate: { primary: '#ff7360', secondary: '#a78bfa', background: '#0b0a10', surface: '#14131b' }
  });
  try { if (root.localStorage.getItem('was-theme') === 'light') bw.setThemeMode('primary'); } catch (e) { /* storage blocked */ }

  var MAX = '1280px';
  var column = { maxWidth: MAX, margin: '0 auto', padding: '0 20px', boxSizing: 'border-box' };
  var mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  var dark = {
    '--was-bg': '#0b0a10', '--was-surface': '#14131b', '--was-surface-2': '#1b1a24', '--was-head': '#17161f',
    '--was-text': '#e9e7ee', '--was-muted': '#a19dab', '--was-border': 'rgba(255,255,255,.08)',
    '--was-accent': '#ff7360', '--was-accent-soft': 'rgba(255,115,96,.14)', '--was-on-accent': '#1d0703',
    '--was-code': '#0f0e15', '--was-chip': 'rgba(255,255,255,.04)'
  };
  var light = {
    '--was-bg': '#f5f4f7', '--was-surface': '#ffffff', '--was-surface-2': '#f0eef4', '--was-head': '#f7f2f5',
    '--was-text': '#1d1b22', '--was-muted': '#5f5a68', '--was-border': 'rgba(0,0,0,.1)',
    '--was-accent': '#c2361f', '--was-accent-soft': 'rgba(194,54,31,.1)', '--was-on-accent': '#ffffff',
    '--was-code': '#f1eef3', '--was-chip': 'rgba(0,0,0,.025)'
  };

  var RULES = {
    ':root': light,
    'html.bw_theme_alt': dark,
    body: { margin: 0, background: 'var(--was-bg)', color: 'var(--was-text)',
      font: '15px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', WebkitFontSmoothing: 'antialiased' },
    '::selection': { background: 'var(--was-accent)', color: 'var(--was-on-accent)' },
    'h1, h2, h3': { lineHeight: 1.2, letterSpacing: '-.01em' },
    'main a, footer a': { color: 'var(--was-accent)' },
    ':focus-visible': { outline: '2px solid var(--was-accent)', outlineOffset: '2px' },
    '.was_hidden': { display: 'none !important' },
    '.was_muted': { color: 'var(--was-muted)' },
    '.was_sr': { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' },
    '@media (prefers-reduced-motion: reduce)': { '*': { transition: 'none !important', animation: 'none !important' } },

    // ---- top bar: thin and always dark, like the other deftio sites ----
    '.was_topnav': { position: 'sticky', top: 0, zIndex: 20, background: '#0f0e14', borderBottom: '1px solid rgba(255,255,255,.07)' },
    '.was_topnav_in': Object.assign({}, column, { height: '52px', display: 'flex', alignItems: 'center', gap: '18px' }),
    '.was_topnav a.was_logo': { display: 'inline-flex', alignItems: 'center', gap: '9px', color: '#f3f1f6', textDecoration: 'none',
      fontWeight: 700, fontSize: '17px', letterSpacing: '-.01em' },
    '.was_topnav a.was_logo:hover': { color: '#fff' },
    '.was_ver': { fontSize: '12px', fontWeight: 500, color: '#8f8b99', fontFamily: mono },
    '.was_tabs': { display: 'flex', gap: '2px', alignItems: 'center', overflowX: 'auto', scrollbarWidth: 'none' },
    '.was_topnav a.was_tab': { color: '#bdb9c6', textDecoration: 'none', padding: '6px 11px', borderRadius: '6px', fontSize: '14px',
      fontWeight: 500, whiteSpace: 'nowrap' },
    '.was_topnav a.was_tab:hover': { color: '#fff', background: 'rgba(255,255,255,.06)' },
    '.was_topnav a.was_tab.was_active': { color: '#fff', background: '#b8321d' },
    '.was_topnav_right': { marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center' },
    '.was_icon_btn': { width: '32px', height: '32px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      borderRadius: '6px', border: '1px solid rgba(255,255,255,.14)', background: 'transparent', color: '#dcd9e2', cursor: 'pointer',
      textDecoration: 'none', padding: 0 },
    '.was_icon_btn:hover': { background: 'rgba(255,255,255,.07)', color: '#fff' },

    // ---- page head: compact gradient band in the magma colours ----
    '.was_hero': { position: 'relative', overflow: 'hidden', color: '#fff',
      background: 'linear-gradient(115deg, #07040f 0%, #2a0c4e 32%, #6a1d78 58%, #c33a62 82%, #f2754f 100%)' },
    '.was_hero::after': { content: '""', position: 'absolute', inset: 0, pointerEvents: 'none',
      background: 'radial-gradient(45% 90% at 95% 0%, rgba(254,202,141,.28), transparent 70%)' },
    '.was_hero_in': Object.assign({}, column, { position: 'relative', zIndex: 1, padding: '18px 20px 16px' }),
    '.was_hero h1': { fontSize: '22px', fontWeight: 750, margin: '0 0 4px' },
    '.was_hero p': { margin: 0, maxWidth: '760px', color: 'rgba(255,255,255,.84)', fontSize: '14.5px' },

    // ---- the instrument ----
    '.was_main': Object.assign({}, column, { padding: '16px 20px 8px' }),
    '.was_panel': { background: 'var(--was-surface)', border: '1px solid var(--was-border)', borderRadius: '10px', overflow: 'hidden',
      boxShadow: '0 10px 30px rgba(0,0,0,.18)' },
    '.was_bar': { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px', padding: '10px 14px',
      borderBottom: '1px solid var(--was-border)' },
    '.was_bar_sub': { background: 'var(--was-surface-2)', padding: '8px 14px' },
    '.was_group': { display: 'inline-flex', alignItems: 'center', gap: '8px' },
    '.was_label': { fontSize: '11px', fontWeight: 650, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--was-muted)' },
    '.was_seg': { display: 'inline-flex', border: '1px solid var(--was-border)', borderRadius: '7px', overflow: 'hidden', background: 'var(--was-chip)' },
    '.was_seg button': { border: 0, borderRight: '1px solid var(--was-border)', background: 'transparent', color: 'var(--was-text)',
      font: '500 13px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', padding: '7px 11px', cursor: 'pointer' },
    '.was_seg button:last-child': { borderRight: 0 },
    '.was_seg button:hover': { background: 'var(--was-accent-soft)' },
    '.was_seg button.was_on': { background: 'var(--was-accent)', color: 'var(--was-on-accent)', fontWeight: 650 },
    '.was_btn': { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 14px', borderRadius: '7px', fontWeight: 600,
      fontSize: '13px', border: '1px solid var(--was-border)', background: 'var(--was-chip)', color: 'var(--was-text)', cursor: 'pointer',
      fontFamily: 'inherit', lineHeight: 1.2, whiteSpace: 'nowrap' },
    '.was_btn:hover': { borderColor: 'var(--was-accent)' },
    '.was_btn.was_on': { background: 'var(--was-accent-soft)', borderColor: 'var(--was-accent)', color: 'var(--was-accent)' },
    '.was_btn_primary': { background: 'var(--was-accent)', borderColor: 'var(--was-accent)', color: 'var(--was-on-accent)', minWidth: '92px', justifyContent: 'center' },
    '.was_btn_primary:hover': { filter: 'brightness(1.08)' },
    '.was_btn_primary.was_running': { background: 'transparent', color: 'var(--was-accent)' },
    '.was_dot': { width: '8px', height: '8px', borderRadius: '50%', background: 'currentColor' },
    '.was_running .was_dot': { background: '#ff3b30', animation: 'was-blink 1.4s infinite' },
    '@keyframes was-blink': { '50%': { opacity: 0.25 } },
    '.was_select': { font: '13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', padding: '6px 8px', borderRadius: '7px',
      border: '1px solid var(--was-border)', background: 'var(--was-surface)', color: 'var(--was-text)', cursor: 'pointer' },
    '.was_range': { width: '160px', accentColor: 'var(--was-accent)' },
    '.was_num': { fontFamily: mono, fontSize: '13px', minWidth: '84px', fontVariantNumeric: 'tabular-nums' },
    '.was_status': { fontSize: '13px', color: 'var(--was-muted)', marginLeft: 'auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' },
    '.was_status.was_err': { color: '#ff8f7f' },
    '.was_swatch': { display: 'inline-block', width: '44px', height: '12px', borderRadius: '3px', border: '1px solid var(--was-border)' },

    // readouts
    '.was_readouts': { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', borderBottom: '1px solid var(--was-border)' },
    '.was_ro': { padding: '9px 14px', borderRight: '1px solid var(--was-border)', minWidth: 0 },
    '.was_ro:last-child': { borderRight: 0 },
    '.was_ro b': { display: 'block', fontFamily: mono, fontSize: '19px', fontWeight: 600, fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', letterSpacing: '-.02em' },
    '.was_ro small': { display: 'block', fontSize: '12px', color: 'var(--was-muted)', fontFamily: mono, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
    '.was_meter': { position: 'relative', height: '7px', borderRadius: '4px', background: 'rgba(127,127,127,.18)', overflow: 'hidden', margin: '7px 0 3px' },
    '.was_meter_fill': { position: 'absolute', left: 0, top: 0, bottom: 0, width: '0%', borderRadius: '4px',
      background: 'linear-gradient(90deg, #35b779 0%, #b5de2b 65%, #fbb43a 82%, #f1605d 100%)', backgroundSize: '220px 100%' },
    '.was_meter_peak': { position: 'absolute', top: 0, bottom: 0, width: '2px', left: '0%', background: 'var(--was-text)' },

    // plots
    '.was_plots': { position: 'relative', background: '#07080c', padding: '6px 6px 8px', display: 'flex', flexDirection: 'column', gap: '6px' },
    '.was_plot_head': { display: 'flex', alignItems: 'baseline', gap: '10px', padding: '2px 6px 0', color: 'rgba(235,235,245,.8)',
      font: '600 12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', letterSpacing: '.02em' },
    '.was_plot_head em': { marginLeft: 'auto', fontStyle: 'normal', color: 'rgba(235,235,245,.38)', fontWeight: 500, fontSize: '11px' },
    '.was_plot_head span': { color: 'rgba(235,235,245,.45)', fontWeight: 500, fontFamily: mono, fontSize: '11px' },
    '.was_plots canvas': { display: 'block', width: '100%', borderRadius: '6px', touchAction: 'none', cursor: 'crosshair' },
    '#was_cv_scope': { height: '150px' },
    '#was_cv_spec': { height: '260px' },
    '#was_cv_gram': { height: '260px' },
    '.was_plots:fullscreen': { padding: '10px', justifyContent: 'stretch' },
    '.was_plots:fullscreen .was_plot': { flex: '1 1 0', display: 'flex', flexDirection: 'column', minHeight: 0 },
    '.was_plots:fullscreen canvas': { flex: '1 1 0', height: 'auto !important', minHeight: 0 },
    '.was_drop': { outline: '2px dashed var(--was-accent)', outlineOffset: '-8px' },

    // intro overlay
    '.was_intro': { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2,
      background: 'radial-gradient(70% 60% at 50% 40%, rgba(20,10,30,.55), rgba(5,5,9,.82))', backdropFilter: 'blur(1.5px)' },
    '.was_intro_card': { maxWidth: '560px', margin: '16px', padding: '22px 24px', borderRadius: '12px', textAlign: 'center',
      background: 'rgba(16,14,24,.9)', border: '1px solid rgba(255,255,255,.12)', color: '#eceaf1', boxShadow: '0 20px 60px rgba(0,0,0,.5)' },
    '.was_intro_card h2': { margin: '6px 0 6px', fontSize: '20px' },
    '.was_intro_card p': { margin: '0 0 16px', color: 'rgba(236,234,241,.75)', fontSize: '14px' },
    '.was_intro_actions': { display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' },
    '.was_intro_card .was_btn': { color: '#eceaf1', borderColor: 'rgba(255,255,255,.2)', background: 'rgba(255,255,255,.04)', padding: '9px 16px', fontSize: '14px' },
    '.was_intro_card .was_btn_primary': { background: '#ff7360', borderColor: '#ff7360', color: '#1d0703' },
    '.was_intro_card small': { display: 'block', marginTop: '14px', color: 'rgba(236,234,241,.55)', fontSize: '12px' },

    // ---- content cards ----
    '.was_cards': { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '14px', margin: '18px 0' },
    '.was_card': { background: 'var(--was-surface)', border: '1px solid var(--was-border)', borderRadius: '8px', overflow: 'hidden' },
    '.was_card_head': { background: 'var(--was-head)', borderBottom: '1px solid var(--was-border)', borderLeft: '4px solid var(--was-accent)', padding: '9px 16px' },
    '.was_card_head h2': { fontSize: '15.5px', fontWeight: 650, margin: 0 },
    '.was_card_body': { padding: '12px 16px', fontSize: '14px' },
    '.was_card_body p': { margin: '0 0 8px' },
    '.was_card_body > :last-child': { marginBottom: 0 },
    '.was_card_body ul': { margin: '0', paddingLeft: '18px' },
    '.was_card_body li': { margin: '0 0 4px' },
    'kbd': { fontFamily: mono, fontSize: '12px', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--was-border)',
      background: 'var(--was-code)', boxShadow: 'inset 0 -1px 0 var(--was-border)' },
    '.was_keys': { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '5px 12px', alignItems: 'center', margin: 0 },
    '.was_keys dd': { margin: 0 },

    // ---- hover help ----
    '.was_tip': { position: 'fixed', zIndex: 50, pointerEvents: 'none', opacity: 0, transform: 'translateY(3px)',
      transition: 'opacity .12s, transform .12s', padding: '9px 12px 10px', borderRadius: '8px', boxSizing: 'border-box',
      background: 'rgba(18,16,26,.97)', color: '#ecebf2', border: '1px solid rgba(255,255,255,.14)',
      boxShadow: '0 12px 32px rgba(0,0,0,.45)', font: '13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
    '.was_tip.was_tip_on': { opacity: 1, transform: 'none' },
    '.was_tip strong': { color: '#fff', fontWeight: 650 },
    '.was_tip kbd': { float: 'right', marginLeft: '8px', color: '#ecebf2', background: 'rgba(255,255,255,.08)', borderColor: 'rgba(255,255,255,.18)' },
    '.was_tip p': { margin: '3px 0 0', color: 'rgba(236,235,242,.8)' },

    // ---- documentation pages ----
    '.was_docmain': { display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: '0 36px', alignItems: 'start', paddingTop: '22px' },
    '.was_toc': { position: 'sticky', top: '72px', maxHeight: 'calc(100vh - 90px)', overflowY: 'auto', fontSize: '13.5px', paddingBottom: '20px' },
    '.was_toc ul': { listStyle: 'none', margin: '8px 0 0', padding: 0, borderLeft: '1px solid var(--was-border)' },
    '.was_toc li a': { display: 'block', padding: '4px 0 4px 12px', marginLeft: '-1px', borderLeft: '2px solid transparent',
      color: 'var(--was-muted)', textDecoration: 'none', lineHeight: 1.35 },
    '.was_toc li.was_toc_sub a': { paddingLeft: '24px', fontSize: '13px' },
    '.was_toc li a:hover': { color: 'var(--was-text)' },
    '.was_toc li a.was_active': { color: 'var(--was-accent)', borderLeftColor: 'var(--was-accent)', fontWeight: 600 },
    '.was_doc': { minWidth: 0, maxWidth: '820px', fontSize: '16px', lineHeight: 1.68, gridColumn: 2 },
    '.was_doc h2': { fontSize: '25px', margin: '44px 0 12px', paddingTop: '6px', scrollMarginTop: '70px' },
    '.was_doc h2:first-child, .was_doc > div > h2:first-child': { marginTop: '4px' },
    '.was_doc h3': { fontSize: '18.5px', margin: '30px 0 8px', scrollMarginTop: '70px' },
    '.was_doc p, .was_doc ul, .was_doc ol': { margin: '0 0 14px' },
    '.was_doc li': { margin: '0 0 6px' },
    '.was_doc a': { color: 'var(--was-accent)', textUnderlineOffset: '2px' },
    '.was_doc strong': { fontWeight: 650 },
    '.was_doc code': { fontFamily: mono, fontSize: '.88em', padding: '1px 5px', borderRadius: '4px', background: 'var(--was-code)',
      border: '1px solid var(--was-border)', whiteSpace: 'nowrap' },
    '.was_doc pre': { overflow: 'auto', padding: '12px 14px', borderRadius: '8px', background: 'var(--was-code)', border: '1px solid var(--was-border)', fontSize: '13.5px' },
    '.was_doc pre code': { border: 0, padding: 0, background: 'none', whiteSpace: 'pre' },
    '.was_doc blockquote': { margin: '0 0 14px', padding: '8px 16px', borderLeft: '4px solid var(--was-accent)', background: 'var(--was-accent-soft)', borderRadius: '0 6px 6px 0' },
    '.was_doc table': { width: '100%', borderCollapse: 'collapse', fontSize: '14.5px', margin: '6px 0 18px', display: 'block', overflowX: 'auto' },
    '.was_doc th, .was_doc td': { textAlign: 'left', padding: '7px 12px', borderBottom: '1px solid var(--was-border)', verticalAlign: 'top' },
    '.was_doc th': { fontSize: '12px', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--was-muted)', fontWeight: 650, whiteSpace: 'nowrap' },
    '.was_doc tbody tr:hover': { background: 'var(--was-chip)' },
    '.was_doc_edit': { marginTop: '36px !important', paddingTop: '14px', borderTop: '1px solid var(--was-border)', fontSize: '14px', color: 'var(--was-muted)' },
    '.was_note': { padding: '14px 18px', borderRadius: '8px', border: '1px solid var(--was-border)', borderLeft: '4px solid var(--was-accent)', background: 'var(--was-surface)' },
    '.was_docnext': { gridColumn: 2, maxWidth: '820px', display: 'flex', justifyContent: 'space-between', gap: '14px', margin: '22px 0 10px' },
    '.was_docnav': { flex: '1 1 0', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--was-border)', background: 'var(--was-surface)',
      color: 'var(--was-text) !important', textDecoration: 'none', fontWeight: 650 },
    '.was_docnav small': { display: 'block', fontWeight: 500, fontSize: '12px', color: 'var(--was-muted)', textTransform: 'uppercase', letterSpacing: '.06em' },
    '.was_docnav:hover': { borderColor: 'var(--was-accent)' },
    '.was_docnav_next': { textAlign: 'right' },

    // ---- live figures ----
    '.was_fig': { margin: '18px 0 24px', padding: '10px', borderRadius: '10px', background: 'var(--was-surface)', border: '1px solid var(--was-border)' },
    '.was_fig_panels': { display: 'grid', gap: '8px', background: '#07080c', borderRadius: '7px', padding: '6px' },
    '.was_fig_n2': { gridTemplateColumns: '1fr 1fr' },
    '.was_fig_cv': { display: 'block', width: '100%', height: '230px', borderRadius: '5px' },
    '.was_fig_ctl': { display: 'flex', flexWrap: 'wrap', gap: '10px 22px', alignItems: 'center', padding: '10px 4px 4px' },
    '.was_fig figcaption': { padding: '4px 4px 2px', fontSize: '14px', color: 'var(--was-muted)', lineHeight: 1.5 },

    // ---- footer ----
    '.was_footer': { borderTop: '1px solid var(--was-border)', marginTop: '10px' },
    '.was_footer_in': Object.assign({}, column, { display: 'flex', gap: '12px 24px', flexWrap: 'wrap', alignItems: 'center',
      justifyContent: 'space-between', padding: '18px 20px 26px', fontSize: '13px', color: 'var(--was-muted)' }),
    '.was_footer_in span': { display: 'inline-flex', alignItems: 'center', gap: '8px' },
    '.was_footer_links': { display: 'flex', gap: '16px', flexWrap: 'wrap' },
    '.was_footer a': { textDecoration: 'none' },
    '.was_footer a:hover': { textDecoration: 'underline' },

    '@media (max-width: 900px)': {
      '.was_readouts': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
      '.was_ro': { borderBottom: '1px solid var(--was-border)' },
      '.was_cards': { gridTemplateColumns: '1fr' },
      '.was_status': { flexBasis: '100%', marginLeft: 0 }
    },
    '@media (max-width: 980px)': {
      '.was_docmain': { display: 'block' },
      '.was_toc': { position: 'static', maxHeight: 'none', marginBottom: '6px', padding: '12px 16px', borderRadius: '8px',
        background: 'var(--was-surface)', border: '1px solid var(--was-border)' },
      '.was_toc ul': { columns: '2 220px' },
      '.was_fig_n2': { gridTemplateColumns: '1fr' }
    },
    '@media (max-width: 620px)': {
      '.was_tabs': { display: 'none' },
      '.was_main': { padding: '10px 8px 6px' },
      '.was_hero_in': { padding: '14px 14px 12px' },
      '#was_cv_spec, #was_cv_gram': { height: '200px' },
      '#was_cv_scope': { height: '120px' },
      '.was_range': { width: '120px' },
      '.was_seg': { flexWrap: 'wrap' },
      '.was_plot_head em': { display: 'none' }
    }
  };

  bw.injectCSS(bw.css(RULES), { id: 'was_css' });
})(this);
