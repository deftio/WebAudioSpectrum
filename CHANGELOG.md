# Changelog

All notable changes to WebAudioSpectrum. Versions follow [semantic versioning](https://semver.org/).

## 1.0.1

Documentation pages, hover help, and a single version number. Done with Claude (Anthropic's AI assistant, through Claude Code) under the maintainer's direction and review.

### New

- **Primer** (`primer.html`): an introduction to digital audio and DSP: sound, sampling and aliasing, quantization,
  decibels, harmonics and the Fourier series, the DFT and FFT, resolution, leakage and windows, reading a spectrum,
  noise and octave bands, spectrograms, pitch and cents, further reading. Five live figures (sampling and aliasing,
  quantization, building waveforms from harmonics, leakage, window shapes and responses) are drawn with the analyzer's
  own DSP code. "Try it" links open the analyzer with matching settings.
- **Guide** (`guide.html`): every source, control, readout and plot, and the design choices behind the measurements
  (own FFT instead of the browser's analyser, raw microphone input, dBFS scaling, power averaging, peak estimation and
  its measured accuracy, bands, pixel resampling, the spectrogram buffer), limits and troubleshooting.
- Both pages are written in Markdown (`docs/primer.md`, `docs/guide.md`), rendered in the page with
  [quikdown](https://github.com/deftio/quikdown) 1.3.8 (vendored with its licence and checksum), with a table of contents
  that follows the reader, light and dark themes, and previous/next links.
- Hover help on every control, readout and plot title in the analyzer, with keyboard shortcuts; it also appears when a
  control gets keyboard focus. A Guide button joins the toolbar.
- Analyzer settings can be set from the URL, for example `?source=tone&toneType=square&scale=log`. The start screen's
  main button follows the chosen source.

### Changed

- The version is set once, in `package.json`. `node tools/version.cjs [x.y.z]` copies it into the pages, the app and
  the README badge, and the tests fail if any of them disagree or the changelog has no section for it. The `VERSION`
  file is gone.
- The top bar links to the Primer and Guide pages instead of GitHub; `AudioSpectra.md` now points to the Primer.
- The light/dark switch moved to `js/site.js`, shared by all pages.

## 1.0.0 (not tagged; included in 1.0.1)

A rewrite of the analyzer: correct measurements, a new interface, and the project plumbing it was missing.
This work was done with Claude (Anthropic's AI assistant, through Claude Code) under the maintainer's direction and review.

### Measurement fixes

- The microphone is opened with echo cancellation, noise suppression and automatic gain control turned off. Before, the
  browser's voice processing shaped the signal before the analyser saw it.
- One FFT path for every mode (`js/dsp.js`). The old "Rectangular" setting was the browser's built-in analyser, which
  always applies a Blackman window and its own smoothing, so the label was wrong. Windows are now honest: rectangular,
  Hann, Hamming, Blackman, Blackman-Harris and flat top, each corrected for coherent gain.
- The spectrum's vertical axis is in dBFS (a full-scale sine reads 0 dB), not raw 0-255 bytes, and traces are scaled to
  the plot. Before, loud bins were clipped off the top of a 200 px canvas.
- The peak readout corrects for the window's scalloping loss: a sine reads its true level within 0.1 dB with every window
  except rectangular.
- The spectrogram's time axis is measured from the real frame rate. Before, it assumed one FFT length per row and
  showed about 4.6 s for what was 1.7 s of history.
- Stop releases the microphone (the browser's recording indicator goes off), instead of only suspending the context.

### New

- Sources: microphone (with input device choice), test signals (sine, square, triangle, sawtooth, logarithmic sweep,
  white and pink noise, with frequency and level), and audio files (open or drag and drop), optionally played through
  the speakers. Nothing is uploaded.
- Readouts: dominant frequency, nearest note with cents, RMS and peak level in dBFS with a meter and clip warning,
  frequency resolution and window length.
- 1/3-octave band view (real-time analyser style), peak hold, freeze, averaging (off, low, medium, high), FFT size
  1024-32768, display range 60-140 dB.
- Oscilloscope with a rising-edge trigger (periodic signals stand still), linear, μ-law and dB amplitude scales, and a
  2-100 ms time span.
- Perceptual colormaps (magma, inferno, viridis, plasma) plus phosphor, ice and grayscale.
- Hover any plot for frequency, note, level or time at the cursor.
- Save the plots as PNG, full-screen mode, keyboard shortcuts, settings remembered between visits.
- Sharp on high-density displays (canvases follow `devicePixelRatio`) and redrawn on resize.
- Dark and light themes.

### Interface

- Rebuilt with [bitwrench.js](https://github.com/deftio/bitwrench) 2.1.17 (lean build, vendored in `vendor/` with its
  licence and a SHA-256 checksum). Bootstrap removed.
- New logo, social preview image, web app manifest and page metadata.
- The spectrogram draws one new row per frame into an offscreen ring buffer, instead of redrawing about 100,000
  rectangles every frame; it is redrawn from history when the scale, colours or size change.

### Project

- Code split into `js/dsp.js`, `js/colormaps.js`, `js/plots.js`, `js/audio.js`, `js/app.js` and `js/styles.js`. Still no
  build step: the page opens from disk or any static server.
- Unit tests for the FFT, windows, levels, peak finding, bands, trigger, scales, notes and colormaps (`npm test`, no
  dependencies), and a repository check that the vendored library matches its checksum.
- GitHub Actions CI, Dependabot for the actions, issue and pull request templates, `CONTRIBUTING.md`,
  `THIRD_PARTY_NOTICES.md`, `VERSION`.
- The old `audioSpectrum.js` is replaced by the files above. `singlepage.html` (the AudioWorklet experiment, which loaded Bootstrap 4 from a CDN that no longer exists) moved to
  `dev/singlepage-worklet.html`; the old address redirects to the analyzer.
- `.gitignore` now ignores the whole `.claude/` directory.

## Before 1.0.0

Untagged history on `main`:

- 2025-10: windowing, sample display and log display adjustments.
- 2025-07: oscilloscope mode, UI updates, comments on the audio processing.
- 2025-07: the spectrogram is redrawn when the log-scale or Hamming options change, by
  [@RaffaeleMorganti](https://github.com/RaffaeleMorganti) (#1).
- 2024-05: `singlepage.html`, an AudioWorklet version.
- 2024-04: first version: spectrum and spectrogram, log scale, Hamming window.
