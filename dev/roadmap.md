# WebAudioSpectrum roadmap

What 1.0.0 delivered from the earlier roadmap, and what is still open. Details of 1.0.0 are in
[CHANGELOG.md](../CHANGELOG.md).

## Done in 1.0.0

- README: screenshots, browser and https/localhost notes, troubleshooting, measurement notes.
- Consistent interface (bitwrench), no Bootstrap, dark and light themes, responsive layout.
- Colormaps (perceptual, phosphor, grayscale), state shown in every control.
- dB axis on the spectrum, time axis on the spectrogram, frequency labels on both.
- Friendly errors for microphone permission, missing devices, insecure pages.
- Canvases sized for `devicePixelRatio` and redrawn on resize; spectrogram ring buffer instead of a full redraw.
- Keyboard shortcuts, ARIA labels, live status region.
- Peak frequency, note and cents, levels, 1/3-octave bands.
- FFT size selector, image export, settings saved between visits.
- Code split into files with no global state outside `WAS`; unit tests; CI; contributing guide.
- The oscilloscope from `singlepage.html` merged into the main page, with a trigger.

## Open

### Analysis
- [ ] Frequency zoom (drag to select a range on the spectrum).
- [ ] Pitch detection by autocorrelation or YIN, for voices and instruments whose fundamental is weak.
- [ ] A- and C-weighting for the level meter and bands.
- [ ] Stereo input: two traces, or a phase scope (Lissajous).
- [ ] Transfer function / frequency response with the sweep or pink noise as reference.
- [ ] Record a short clip and analyse it offline at higher resolution.

### Display
- [ ] Spectrogram speed control and longer history.
- [ ] Horizontal (time left to right) spectrogram layout.
- [ ] Marker readouts: place two cursors and read the difference.

### Technical
- [ ] Move the FFT to a Worker or AudioWorklet for very large sizes.
- [ ] Optional WebGL spectrogram.
- [ ] Offline use (service worker) on top of the web manifest.
- [ ] Browser smoke test in CI (Playwright), and reports from Firefox and Safari.
- [ ] ESLint configuration.
