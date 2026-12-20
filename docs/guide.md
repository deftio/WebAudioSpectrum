# Using the analyzer

This guide covers every control and readout, then explains how the analyzer measures and why it was built that way. For the background (sampling, decibels, FFTs, windows) see the [Primer](primer.html). Hover any control in the analyzer for a short version of the same help.

## Quick start

1. Open the [analyzer](./) and choose a source: **Use microphone**, **Play a test signal** or **Open an audio file**.
2. The oscilloscope, spectrum and spectrogram start moving, and the readouts fill in.
3. Hover a plot for the frequency, note and level under the cursor. Press <kbd>Space</kbd> to freeze the display, <kbd>Enter</kbd> to stop.

Settings are remembered in your browser between visits. Nothing is recorded or uploaded: the page has no server side, and audio never leaves it.

## Sources

### Microphone

The browser asks for permission the first time. After that, the **Input** list shows the devices it can see; pick one to switch. The analyzer opens the microphone with **echo cancellation, noise suppression and automatic gain control turned off**, because those are designed for calls and would change the very things you want to measure (see [Why voice processing is off](#why-voice-processing-is-off)). The microphone is never played back through the speakers, so there is no feedback.

Built-in laptop and phone microphones are cheap and directional, and roll off at the low and high ends. A spectrum of them shows the microphone as well as the sound.

### Test signal

A signal generated in the page, at a known level, for checking the analyzer and for learning:

| Signal | What you should see |
|---|---|
| **Sine** | One peak at the set frequency, at the set level (−6 dBFS reads −6.0 dBFS on the Peak readout). |
| **Square** | Odd harmonics, falling 6 dB per octave on the log axis. |
| **Triangle** | Odd harmonics, falling 12 dB per octave. |
| **Saw** | Every harmonic, falling 6 dB per octave. |
| **Sweep** | A sine rising from 20 Hz to 20 kHz in 8 seconds, on a logarithmic curve; a straight line in the spectrogram on the log axis. |
| **White** | Noise with equal power per hertz: flat per bin, rising 3 dB per octave in 1/3-octave bands. |
| **Pink** | Noise with equal power per octave: falling 3 dB per octave per bin, flat in 1/3-octave bands. |

**Freq** sets the frequency (20 Hz to 20 kHz, on a log slider), **Level** the peak level in dBFS. **Listen** plays the signal through your speakers; it is off by default, so turn the volume down before you press it.

The square, triangle and saw come from the browser's oscillators, which are **band-limited**: they contain no harmonics above Nyquist, so there is no aliasing. A naive square wave computed sample by sample would fold its high harmonics back down into the audible range.

### Audio file

Choose a file, or drop one on the plots. Anything the browser can decode works (WAV, MP3, AAC, Ogg, FLAC in most browsers; the audio track of a video file too). The file loops; **Freeze** pauses it. **Listen** is on by default for files.

## Controls

| Control | Does | Key |
|---|---|---|
| **Start / Stop** | Starts the chosen source; stop releases the microphone. The last frames stay on screen. | <kbd>Enter</kbd> |
| **Freeze** | Holds the display (and pauses a file) so you can hover and read values. | <kbd>Space</kbd> |
| **Freq: Lin / Log** | Frequency axis. Log gives each octave the same width, as hearing does; linear shows harmonic spacing evenly and the top octaves in detail. | <kbd>L</kbd> |
| **Window** | The window applied before the FFT. Hann is a good default; see [Leakage and windows](primer.html#leakage-and-windows). | <kbd>W</kbd> |
| **FFT** | Frame size, 1024 to 32768 samples. Larger resolves closer frequencies and responds more slowly. | |
| **Avg** | Averaging over time: off, low, medium, high. | <kbd>A</kbd> |
| **Range** | Vertical range of the spectrum and spectrogram: 0 dBFS down to −60 … −140 dBFS. | |
| **Colors** | Colormap for the spectrogram and the spectrum fill. | <kbd>C</kbd> |
| **View: Line / 1/3 oct** | The spectrum as a per-bin trace, or as 31 third-octave bands. | <kbd>B</kbd> |
| **Peak hold** | Keeps the highest level at each frequency, falling back at 18 dB per second. | <kbd>P</kbd> |
| **Scope** | Shows or hides the oscilloscope. | <kbd>O</kbd> |
| **Scope: Linear / μ-law / dB** | The oscilloscope's amplitude scale. | |
| **Scope time span** | How much time the oscilloscope shows across its width, 2 to 100 ms. | |
| **PNG** | Saves the visible plots as one image, with the settings in a header line. | <kbd>S</kbd> |
| **Full screen** | The plots fill the screen; <kbd>Esc</kbd> to leave. | <kbd>F</kbd> |

## Readouts

| Readout | Means |
|---|---|
| **Peak** | Frequency and level of the strongest component between 20 Hz and 20 kHz, after correcting for the window (see [The peak readout](#the-peak-readout)). Shows "below range" when nothing rises above the bottom of the display. |
| **Note** | The equal-tempered note nearest the peak (A4 = 440 Hz), and the offset in cents. "In tune" means within ±5 cents. |
| **Level (RMS)** | The RMS level of the last 8192 samples (about 170 ms at 48 kHz), in dBFS. The bar spans −60 to 0 dBFS; the thin marker is the peak sample. `CLIP` appears when a sample reaches full scale. |
| **Resolution** | Bin spacing (`fs / N`), frame length (`N / fs`) and the window's noise bandwidth in hertz. |
| **Sample rate** | The rate the audio device runs at, which the browser chooses (usually 44.1 or 48 kHz). |

## The plots

### Oscilloscope

The waveform of the most recent audio. It is **triggered**: the trace starts where the signal crosses zero going upward (`TRIG ↑ 0`), so a steady tone stands still instead of drifting. When there is no such crossing within the last 50 ms (silence, or noise without zero crossings) it runs free and says `FREE RUN`.

- **Linear** shows sample values as they are.
- **μ-law** compresses the scale as telephone codecs do (μ = 255, from ITU-T G.711), so quiet detail and loud peaks are both visible. See the companion project [companders](https://github.com/deftio/companders).
- **dB** plots the level of each sample on a 60 dB scale, keeping its sign.

When there are more samples than pixels, each pixel column draws the minimum-to-maximum range of its samples, so short spikes are never lost between pixels.

### Spectrum

The level at each frequency in dBFS, newest frame only (plus averaging, if on). Hover for the frequency and its note, the trace level at that frequency, and the level at the cursor height.

In **1/3 oct** view each bar is the total power in one third-octave band, from 20 Hz to 20 kHz. A sine inside a band reads its own level.

### Spectrogram

The spectrum over time: one row per screen refresh, newest at the top, about four seconds of history. The time labels are measured from the actual refresh rate. Hover for frequency, time ago and level.

Changing the scale, range or colormap redraws the whole history, not just new rows.

## How it measures, and why

### One FFT for everything

The Web Audio API includes an `AnalyserNode` that can return a ready-made spectrum. The analyzer does not use it for the spectrum, for three reasons:

1. Its window is fixed: always Blackman. A "rectangular" or "Hamming" option built on it would be mislabelled.
2. Its smoothing is built in, and its byte output is clamped to a fixed dB range and rounded to 256 steps.
3. Its levels are not corrected for the window's gain, so a full-scale sine does not read 0 dB and levels cannot be checked directly against a known signal.

Instead, two `AnalyserNode`s are used only as **sample taps**: one returns the latest `N` samples for the FFT, the other a fixed 8192 samples for the oscilloscope and level meter. Everything else happens in [`js/dsp.js`](https://github.com/deftio/WebAudioSpectrum/blob/main/js/dsp.js): window, radix-2 FFT, scaling, averaging, peak finding and bands. That code has no browser dependencies and is covered by unit tests that check it against a direct DFT and against tones of known level.

### Why voice processing is off

Browsers open microphones for video calls by default: echo cancellation removes what the speakers are playing, noise suppression removes steady sounds (hum, fans, tones), and automatic gain control rides the level up and down. All three would change the spectrum you are trying to see, so the analyzer asks for raw input (`echoCancellation`, `noiseSuppression` and `autoGainControl` all false). Some devices and operating systems apply their own processing anyway, below the browser.

### Scaling: dBFS for tones

Each window is **periodic** (its formula is divided by `N`, not `N − 1`), the standard choice for spectral analysis because it tiles seamlessly. Every window reduces the level of what passes through it by its **coherent gain** (the average of the window: 0.5 for Hann). The analyzer divides that out and doubles the one-sided bins, so **a full-scale sine reads 0 dBFS at its bin with every window**. You can check it with the test signal: a sine at −6 dBFS reads −6.0.

This scaling is right for tones. For noise, a per-bin level depends on the FFT size and on the window's noise bandwidth (see [Tones and noise read differently](primer.html#tones-and-noise-read-differently)); the band view accounts for that.

### Averaging is on power

Averaging is an exponential moving average of each bin's **power**, not of its dB value (averaging dB would bias noise readings low). The settings weight the previous average by 0.5, 0.8 or 0.93, which at 60 frames per second is a time constant of about 25 ms, 75 ms or 230 ms. The first frame after a start is taken as is, so a new source does not fade in.

### The peak readout

The strongest bin is refined by fitting a parabola through it and its neighbours on the dB scale, which places the frequency between bins. The level is then corrected by the window's own response at that offset, computed from the window itself, so the reading does not depend on where the tone falls between bins. Measured against test tones at 48 kHz with a 4096-point FFT:

| Window | Frequency error | Level error |
|---|---|---|
| Hann, Hamming | < 0.3 Hz | < 0.07 dB |
| Blackman, Blackman-Harris | < 0.2 Hz | < 0.02 dB |
| Flat top | < 2 Hz | < 0.01 dB |
| Rectangular | up to 2 Hz | about 1.4 dB in our tests |

The rectangular window's broad sidelobes defeat the parabola. Use it to see leakage, not to measure.

### 1/3-octave bands

Bands follow the base-2 series with 1 kHz as reference (the IEC 61260 nominal centres are rounded versions of these). Each band sums the power of the bins whose centres fall inside it and divides by the window's noise bandwidth, so that a sine reads its own level and noise reads its true band power. Bands narrower than one bin (the lowest ones with a small FFT) take the level of the nearest bin; use a larger FFT for accurate low bands.

### From bins to pixels

A 4096-point FFT has 2049 bins, and a plot is a few hundred to a few thousand pixels wide. On a log axis the top octave alone holds half the bins and the bottom octaves only a few. So the analyzer resamples per pixel column: where a column covers several bins it takes the **maximum**, so a narrow peak never disappears between pixels; where bins are wider than a column it interpolates between them. The log axis starts at 20 Hz.

### The spectrogram buffer

Each new spectrum is drawn as one row into an offscreen image used as a ring buffer, so each frame costs one row, not a redraw of the whole picture. A copy of every row is also kept at 2/3 dB steps (−160 to +10 dB), which is what lets a change of scale, range or colours redraw the history instead of clearing it.

### Level

The level meter is unweighted RMS in dBFS, so a full-scale sine reads −3.01 dBFS. (The AES17 convention adds 3 dB so that a full-scale sine reads 0; this analyzer does not.)

### Colormaps

Magma, inferno, viridis and plasma are perceptually uniform: brightness rises steadily from quiet to loud, so equal dB steps look equal and the picture survives grayscale printing and most colour blindness. Phosphor and ice are single-hue alternatives; grayscale is for printing.

### Built without a build step

The page is plain HTML and JavaScript. The interface is composed with [bitwrench.js](https://github.com/deftio/bitwrench) and these pages are rendered from Markdown with [quikdown](https://github.com/deftio/quikdown); both are vendored in the repository with their licences and checksums. There are no trackers, no analytics and no network requests beyond loading the page.

## Limits

- **Not a sound level meter.** Levels are relative to digital full scale. Without a calibrated microphone and known gain there is no way to convert to dB SPL.
- **One channel.** Stereo files and devices are mixed to mono before analysis.
- **The device sets the sample rate**, and the operating system may resample. Some Bluetooth headsets switch to 16 kHz or lower when their microphone is in use, which limits the spectrum to 8 kHz.
- **Frames follow the screen.** One spectrum is computed per display refresh (usually 60 per second), on the latest `N` samples. Frames overlap for large FFTs and skip samples for small ones; this is a display, not a continuous measurement. A background tab stops updating.
- **Microphones colour the sound.** Built-in microphones have uneven frequency responses and often filter out the lowest frequencies.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Microphone access was blocked" | Allow the microphone from the icon in the address bar, then press Start. On macOS also check System Settings → Privacy & Security → Microphone for your browser. |
| No devices in the Input list | The list appears after permission is granted. |
| The microphone does nothing on a `file://` page | Some browsers allow microphones only on `https://` or `localhost` pages. Run `python3 -m http.server` in the project folder and open http://localhost:8000/. |
| Flat line on the oscilloscope | The input is silent or muted; the level reads −∞ dBFS. |
| The spectrum is too jumpy, or too slow | Change **Avg**; use a smaller FFT for faster response. |
| A file will not play | The browser cannot decode that format; try WAV or MP3. |
| These pages show an error instead of text | They load their text with `fetch`, which browsers block on `file://` pages. Use a local server, or read them [on GitHub](https://github.com/deftio/WebAudioSpectrum/tree/main/docs). |
