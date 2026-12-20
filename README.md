# <a href="https://deftio.github.io/WebAudioSpectrum/"><img src="img/logo.svg" width="40" height="40" alt="WebAudioSpectrum logo" align="absmiddle"></a> WebAudioSpectrum

**A real-time audio spectrum analyzer, spectrogram and oscilloscope that runs in your browser.**
Use your microphone, a built-in test signal or an audio file. Nothing is installed and no audio leaves the page.

[![Version](https://img.shields.io/badge/version-1.0.1-ff7360.svg)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE.txt)
[![CI](https://github.com/deftio/WebAudioSpectrum/actions/workflows/ci.yml/badge.svg)](https://github.com/deftio/WebAudioSpectrum/actions/workflows/ci.yml)
[![No build step](https://img.shields.io/badge/build-none-teal.svg)](#run-it-locally)

[**Open the analyzer**](https://deftio.github.io/WebAudioSpectrum/) ·
[Primer: digital audio and DSP](https://deftio.github.io/WebAudioSpectrum/primer.html) ·
[Guide](https://deftio.github.io/WebAudioSpectrum/guide.html) ·
[Changelog](CHANGELOG.md)

![A sawtooth at 440 Hz: the triggered waveform, its harmonic series on a log frequency axis, and a magma spectrogram showing an earlier sweep](img/screenshot.png)

## What you get

| | |
|---|---|
| **Oscilloscope** | The waveform, triggered on a rising zero crossing so periodic sounds stand still. Linear, μ-law or dB amplitude; 2 to 100 ms across the screen. |
| **Spectrum** | FFT magnitude in dBFS on a linear or log frequency axis, as a line or as 1/3-octave bands. A full-scale sine reads 0 dB in every window. Peak hold and averaging. |
| **Spectrogram** | The spectrum over time, newest at the top, in magma, inferno, viridis, plasma or other colormaps. |
| **Readouts** | Dominant frequency, nearest note and cents, RMS and peak level with a meter and clip warning, bin width and window length. |

Sources: microphone (pick the input device), test signals (sine, square, triangle, sawtooth, log sweep, white and pink noise, with frequency and level), or an audio file (open it or drop it on the plots). Test signals and files can be played through your speakers.

Plus: hover help on every control, six window functions, FFT sizes from 1024 to 32768, display range from 60 to 140 dB, hover readouts on every plot, freeze, save as PNG, full screen, keyboard shortcuts, dark and light themes. Settings are remembered.

![The analyzer during a 20 Hz to 20 kHz sweep](img/demo.gif)

## Things to try

- **Square wave:** only odd harmonics, falling 6 dB per octave. **Triangle:** odd harmonics, falling 12 dB per octave. **Sawtooth:** every harmonic.
- **Sweep with the log scale:** a straight line in the spectrogram, because a log sweep spends equal time in each octave.
- **Pink noise in 1/3-octave view:** flat bands. White noise rises 3 dB per octave (1 dB per band).
- **Windows on a sine:** rectangular shows wide leakage skirts, Blackman-Harris almost none, flat top the most accurate level.
- **Whistle or sing** and read the note off the display.

## Keyboard

| Key | Does | Key | Does |
|---|---|---|---|
| <kbd>Enter</kbd> | Start or stop | <kbd>C</kbd> | Next colormap |
| <kbd>Space</kbd> | Freeze | <kbd>B</kbd> | Line or 1/3-octave view |
| <kbd>L</kbd> | Linear or log frequency | <kbd>P</kbd> | Peak hold |
| <kbd>W</kbd> | Next window | <kbd>O</kbd> | Show or hide the scope |
| <kbd>A</kbd> | Next averaging setting | <kbd>F</kbd> / <kbd>S</kbd> | Full screen / save PNG |

## How it measures

- **Input.** The microphone is opened with echo cancellation, noise suppression and automatic gain turned off, so you see the signal the hardware gives, not the browser's voice processing. The microphone is never played back.
- **Analysis.** Two `AnalyserNode`s are used only as sample taps. The spectrum is computed in [`js/dsp.js`](js/dsp.js): a periodic window, a radix-2 FFT, and power scaled so that a full-scale sine reads 0 dBFS at its bin (the window's coherent gain is divided out). Averaging is exponential, on power.
- **Peak readout.** Parabolic interpolation on the dB values gives the frequency; the level is corrected by the window's response at that offset, so it is accurate to about 0.1 dB with every window but rectangular.
- **Bands.** 1/3-octave bands (base 2, 1 kHz reference) sum bin power and divide by the window's equivalent noise bandwidth, so a sine in a band reads its own level.
- **Resolution.** Bin width is sample rate / FFT size (11.7 Hz at 48 kHz and 4096 points), the window spans FFT size / sample rate (85 ms). Larger FFTs resolve closer frequencies and react more slowly. The resolution readout also shows the window's noise bandwidth.

The [Guide](https://deftio.github.io/WebAudioSpectrum/guide.html) ([Markdown](docs/guide.md)) covers every control and the reasons behind each of these choices, with measured accuracy. The [Primer](https://deftio.github.io/WebAudioSpectrum/primer.html) ([Markdown](docs/primer.md)) introduces digital audio and DSP from scratch, with live figures.

## Run it locally

There is no build step and nothing to install.

```sh
git clone https://github.com/deftio/WebAudioSpectrum
cd WebAudioSpectrum
python3 -m http.server 8000      # or: npx http-server
```

Open http://localhost:8000/. The Primer and Guide load their text with `fetch`, so they need a server; the analyzer itself also opens straight from disk. Browsers allow microphone access only on `https://` pages and on `localhost`. Opening `index.html` from disk works for test signals and files, and for the microphone in most browsers.

Tested in Chrome. It uses only standard Web Audio, canvas and media APIs, which current Edge, Firefox and Safari also support; reports from other browsers are welcome.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Microphone access was blocked" | Allow the microphone from the icon in the address bar, then press Start again. |
| No microphone in the list | The device list appears after permission is granted. Check the operating system's privacy settings for the browser. |
| Flat line on the scope | The input is silent or muted. The level readout shows −∞ dBFS. |
| The spectrum is too jumpy or too slow | Change **Avg**, or use a smaller FFT for faster response. |
| A file will not play | The browser cannot decode that format. Try WAV, MP3, AAC or Ogg. |

## Project layout

| File | What it is |
|---|---|
| `index.html` | The analyzer page: metadata, header, footer. The analyzer itself is built by `js/app.js`. |
| `primer.html`, `guide.html` | Documentation pages; their text is `docs/primer.md` and `docs/guide.md`, rendered by `js/docs.js` with quikdown. |
| `js/figures.js` | The Primer's live figures. |
| `js/site.js` | Shared by all pages: the light/dark switch. |
| `js/dsp.js` | FFT, windows, spectrum, peak, bands, levels, trigger, note names, axis ticks. No DOM; runs in Node for the tests. |
| `js/colormaps.js` | Colormap lookup tables. |
| `js/plots.js` | Canvas renderers for the scope, spectrum and spectrogram. |
| `js/audio.js` | The Web Audio graph and the three sources. |
| `js/app.js` | The interface, built with [bitwrench.js](https://github.com/deftio/bitwrench); settings and the render loop. |
| `js/styles.js` | Theme and styles, written as data with `bw.css()`. |
| `vendor/` | bitwrench 2.1.17 (lean build) and quikdown 1.3.8, with licences and checksums. |
| `tests/` | `npm test` (Node's built-in runner, no dependencies). |
| `tools/` | `version.cjs` sets the version; optional browser smoke test and README image capture (need Playwright). |
| `dev/` | Earlier versions, kept for reference. |

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm test` before sending a change, and try it in a browser.

## Licence

MIT; see [LICENSE.txt](LICENSE.txt). Third-party components and their licences are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Related: [companders](https://github.com/deftio/companders), the companding used by the oscilloscope's μ-law scale.
