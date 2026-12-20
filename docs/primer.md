# Digital audio and DSP: a primer

This page covers the ideas behind the analyzer: what sound is, how a computer stores it, and how a spectrum is computed from it. It assumes no background beyond school maths. The figures are live and use the same code as the analyzer, so you can change their settings and watch what happens.

When you want to try something on real sound, the **Try it** links open the analyzer with the right settings.

## Sound is a pressure wave

A sound is a small, fast change in air pressure. A loudspeaker cone pushes air forward and pulls it back; the ripple travels to your ear at about 343 m/s, and your eardrum moves with it. A microphone does the reverse: its diaphragm moves with the pressure and produces a voltage that follows it.

Plotting that voltage against time gives the **waveform**. That is the view the analyzer's oscilloscope shows.

Two numbers describe a simple repeating wave:

- **Frequency**: how many cycles per second, in hertz (Hz). We hear frequency as **pitch**. People hear from about 20 Hz to 20 kHz when young; the upper limit falls with age, often to 12-16 kHz in adults. The A above middle C is 440 Hz.
- **Amplitude**: how large the swings are. We hear it as **loudness**, roughly on a logarithmic scale: ten times the power sounds only about twice as loud.

Real sounds are rarely a single frequency. A voice, a violin or a door slam is many frequencies at once, each with its own amplitude, and they change over time. The rest of this primer is about seeing those ingredients.

## From sound to numbers

A computer cannot store a continuous voltage. An **analogue-to-digital converter** (ADC) measures it at regular instants, **sampling**, and rounds each measurement to one of a fixed set of values, **quantization**. The result is a list of numbers, the **samples**.

### Sampling and the Nyquist limit

The **sample rate** `fs` is how many samples are taken per second. Audio uses 44,100 Hz (CDs) or 48,000 Hz (video, most computers and phones). The analyzer shows the rate your device runs at.

Sampling at `fs` can represent frequencies only up to **`fs / 2`**, the **Nyquist frequency**: 22.05 kHz for 44.1 kHz audio, 24 kHz for 48 kHz. That is why the analyzer's frequency axis stops there.

A frequency above Nyquist does not vanish. Its samples are identical to those of a lower frequency, so after sampling it looks exactly like the lower one. This is **aliasing**: a tone at `fs/2 + d` appears at `fs/2 − d`. Converters prevent it with an analogue low-pass filter before the ADC that removes everything above Nyquist.

Move the slider past the Nyquist line in the figure below. The dots are the samples; the dashed curve is the lowest-frequency wave through them, which is what the digital signal "is".

```figure
sampling
```

### Quantization and bit depth

Each sample is stored with a fixed number of **bits**. With `B` bits there are `2^B` levels: 65,536 for 16-bit audio, about 16.7 million for 24-bit. Rounding to the nearest level adds a small error, heard as a faint hiss when it is large enough.

The ratio between the largest signal and that rounding noise is about **6.02 × B + 1.76 dB**: 98 dB for 16 bits, 146 dB for 24. Each extra bit halves the error and buys 6 dB.

```figure
quantization
```

Inside the browser, the Web Audio API hands samples over as 32-bit floating-point numbers between −1.0 and +1.0, whatever the hardware's bit depth. **Full scale** means ±1.0: the largest signal the system can represent before it clips.

### Clipping

A signal that tries to go beyond full scale is cut flat at ±1.0: it **clips**. Clipping adds harmonics that were not in the original sound, heard as harsh distortion. The analyzer's level readout warns `CLIP` when the peak reaches full scale.

## Decibels

Audio levels span an enormous range, so they are given on a logarithmic scale, in **decibels** (dB). A decibel value is always a ratio to some reference.

- For amplitudes (voltage, pressure, sample values): **`dB = 20 × log10(a / a_ref)`**.
- For power or energy: **`dB = 10 × log10(p / p_ref)`**. Power goes as amplitude squared, so both formulas give the same number for the same signal.

In digital audio the reference is full scale, and the unit is **dBFS** (decibels relative to full scale). 0 dBFS is the largest possible level; everything else is negative.

| Change in amplitude | Change in level |
|---|---|
| × 2 | +6.02 dB |
| × 1/2 | −6.02 dB |
| × 1/10 | −20 dB |
| × 1/100 | −40 dB |
| × 1/1000 | −60 dB |
| × 1/√2 (power halved) | −3.01 dB |

dBFS is not loudness in the room. Sound pressure level (dB SPL) needs a calibrated microphone, and the same sound can read very differently on two devices. The analyzer measures dBFS only.

## Time and frequency

Any repeating waveform can be built by adding sine waves whose frequencies are whole-number multiples of the repetition rate. The lowest, at the repetition rate, is the **fundamental**; the others are **harmonics**. This is the **Fourier series**, and it is why a spectrum analyzer is useful: it shows which sines a sound is made of, and how strong each one is.

The classic waveforms have simple recipes. With fundamental `f0`, harmonic `n` is at `n × f0`:

| Waveform | Harmonics present | Amplitude of harmonic n | Slope on a log axis |
|---|---|---|---|
| Sine | none (fundamental only) | — | — |
| Square | odd only (1, 3, 5, …) | 1/n | −6 dB per octave |
| Triangle | odd only, alternating sign | 1/n² | −12 dB per octave |
| Sawtooth | all (1, 2, 3, …) | 1/n | −6 dB per octave |

Add harmonics one by one in the figure and watch the shape converge. The overshoot that remains at a square wave's edges, about 9 %, never goes away however many harmonics are added: it is the **Gibbs phenomenon**.

```figure
harmonics
```

The mix of harmonics is much of what makes a flute sound different from a clarinet playing the same note: **timbre**. A clarinet's low register is strong in odd harmonics, much like a square wave.

Two views of the same signal:

- The **time domain** (oscilloscope) shows shape: attacks, peaks, clipping, how a sound starts and stops.
- The **frequency domain** (spectrum) shows content: pitch, harmonics, hum, noise, resonances.

The Fourier transform converts between them without losing anything. **Try it:** [square wave](./?source=tone&toneType=square&scale=log&style=line), [triangle](./?source=tone&toneType=triangle&scale=log&style=line), [sawtooth](./?source=tone&toneType=sawtooth&scale=log&style=line).

## The DFT and the FFT

The analyzer works on a block of the most recent `N` samples, called a **frame** (4096 by default). The **discrete Fourier transform** (DFT) turns that frame into `N` complex numbers, one per **frequency bin**. For real-valued audio only the first `N/2 + 1` bins are distinct (from 0 Hz up to Nyquist); the rest mirror them.

- **Bin `k` is centred at `f_k = k × fs / N`.** At 48 kHz with `N = 4096` the bins are 11.72 Hz apart.
- The **magnitude** of bin `k` says how much of that frequency is in the frame; the **angle** gives its phase. A spectrum display shows the magnitude, in dB.
- The DFT of `N` samples takes about `N²` multiplications. The **fast Fourier transform** (FFT) computes the same result in about `N × log2(N)`: for 4096 samples, 49,000 operations instead of 16.8 million. The analyzer uses the classic radix-2 Cooley-Tukey FFT, which needs `N` to be a power of two.

### Resolution against response

A frame of `N` samples lasts `N / fs` seconds, and its bins are `fs / N` apart. The two multiply to one, so you cannot have both:

| FFT size at 48 kHz | Bin spacing | Frame length | Good for |
|---|---|---|---|
| 1024 | 46.9 Hz | 21 ms | Fast changes, drums, speech timing |
| 4096 | 11.7 Hz | 85 ms | General use |
| 16384 | 2.9 Hz | 341 ms | Close tones, low notes, hum |
| 32768 | 1.5 Hz | 683 ms | Fine pitch, slow analysis |

To tell two tones apart they must be a few bins apart (how many depends on the window, below). On a log axis this matters most at the bottom: the notes E1 and F1 are only 2.5 Hz apart, so a 4096-point FFT cannot separate them.

## Leakage and windows

The DFT assumes the frame repeats forever. If the frame holds a whole number of cycles of a tone, the repeat is seamless and the tone lands in one bin. Almost always it does not: the frame's ends do not meet, the jump at the seam adds frequencies that were not in the sound, and the tone's energy spreads into neighbouring bins. That spreading is **spectral leakage**.

A **window** fixes most of it. Before the FFT, the frame is multiplied by a smooth curve that falls to zero at both ends, so there is no seam. The price is that each tone becomes a few bins wide, and the window's shape trades the width of that peak (its **main lobe**) against how far the leakage skirts reach (its **sidelobes**).

Try both settings below. With the rectangular window (no window) and the tone between two bins, the skirts reach far down the spectrum; with Hann they drop away quickly.

```figure
leakage
```

The windows offered by the analyzer, and what each one costs:

```figure
windows
```

| Window | Highest sidelobe | Noise bandwidth (ENBW, bins) | Worst-case scalloping loss | Good for |
|---|---|---|---|---|
| Rectangular | −13 dB | 1.00 | 3.9 dB | Signals that fit the frame exactly; showing leakage |
| Hann | −31 dB | 1.50 | 1.4 dB | General use (the default) |
| Hamming | −43 dB | 1.36 | 1.8 dB | Close tones of similar level |
| Blackman | −58 dB | 1.73 | 1.1 dB | Weak tones next to strong ones |
| Blackman-Harris (4-term) | −92 dB | 2.00 | 0.8 dB | High dynamic range |
| Flat top | −93 dB | 3.77 | 0.01 dB | Accurate amplitude readings |

- **Scalloping loss** is how much a tone exactly between two bins reads low. The analyzer's peak readout corrects for it; the trace itself does not.
- **ENBW** (equivalent noise bandwidth) is how wide each bin is for noise, in bins. Wider windows collect more noise per bin, so the noise floor sits higher.

**Try it:** a [sine with the rectangular window](./?source=tone&toneType=sine&window=rect&toneFreq=1000), then press <kbd>W</kbd> to step through the others.

## Reading a spectrum

### Tones and noise read differently

A tone puts all its power in one place, so its peak reads its level: a −20 dBFS sine reads −20 dB with every window. Noise is spread over all frequencies, so each bin catches only a slice of it, and that slice gets thinner as bins get narrower. **Double the FFT size and a tone stays put, while the noise floor drops 3 dB.** That is also how a large FFT digs a weak tone out of noise.

So the height of a noise floor on a per-bin spectrum depends on the FFT size and window as well as the signal. For noise, compare levels in bands instead.

### White and pink noise, and octave bands

**White noise** has equal power per hertz. On a per-bin spectrum it looks flat. **Pink noise** has equal power per octave, so per hertz it falls 3 dB per octave.

Human hearing, and music, work in octaves. **Fractional-octave bands** group bins into bands of constant width on a log scale. Each 1/3-octave band is about 23 % of its centre frequency wide, and there are 31 of them from 20 Hz to 20 kHz. In bands, pink noise looks flat and white noise rises 3 dB per octave. This is the view live-sound engineers call an RTA (real-time analyser).

**Try it:** [pink noise in 1/3-octave bands](./?source=tone&toneType=pink&style=bands&scale=log), then switch to White.

### Averaging and peak hold

Noise and music fluctuate from frame to frame. **Averaging** combines successive frames so the trace settles; it also makes the display slower to respond. **Peak hold** keeps the highest level seen at each frequency, falling back slowly, which catches brief events that averaging would hide.

## Spectrograms

A spectrum shows one moment. A **spectrogram** stacks spectra over time: frequency across, time down, level as colour. Mathematically it is a **short-time Fourier transform** (STFT): a sequence of windowed FFTs on overlapping frames.

The same trade-off applies in two dimensions. A long frame resolves frequency finely but smears time; a short frame shows sharp timing but blurs frequency. Speech is often analysed with frames of 20-30 ms; music with longer ones.

The colours come from a **colormap**. Perceptually uniform maps such as magma, inferno and viridis change brightness steadily from one end to the other, so equal steps in dB look like equal steps in colour, and they still read correctly in grayscale and for most colour-blind viewers. Rainbow maps do neither and invent edges that are not in the data.

**Try it:** a [log sweep](./?source=tone&toneType=sweep&scale=log) draws a straight line on the log axis, because it spends the same time in every octave.

## Pitch and notes

Western music divides the octave (a doubling of frequency) into 12 equal **semitones**, each a ratio of 2^(1/12) ≈ 1.0595. With A4 at 440 Hz, MIDI note number `m` has frequency

`f = 440 × 2^((m − 69) / 12)`

and a frequency maps back to `m = 69 + 12 × log2(f / 440)`. The fraction left over, times 100, is the offset in **cents**: 100 cents per semitone. Most people notice a difference of about 5-10 cents between two notes played one after the other.

The analyzer names the note nearest the strongest peak. For most instruments the strongest peak is the fundamental; for some (low piano notes, small loudspeakers, voices) a harmonic can be stronger, and the note shown will be an octave or more too high. Our hearing still infers the pitch from the harmonic pattern even when the fundamental is missing entirely.

## Further reading

- Julius O. Smith III, [*Mathematics of the Discrete Fourier Transform*](https://ccrma.stanford.edu/~jos/mdft/) and [*Spectral Audio Signal Processing*](https://ccrma.stanford.edu/~jos/sasp/), free online from Stanford's CCRMA.
- Fredric J. Harris, "On the use of windows for harmonic analysis with the discrete Fourier transform", *Proceedings of the IEEE* 66(1), 1978. The classic survey of windows.
- G. Heinzel, A. Rüdiger and R. Schilling, *Spectrum and spectral density estimation by the DFT*, Max Planck Institute for Gravitational Physics, 2002. A practical guide to scaling, ENBW and flat-top windows.
- Richard G. Lyons, *Understanding Digital Signal Processing*. A readable textbook.
- W3C, [*Web Audio API*](https://www.w3.org/TR/webaudio/). The browser interface this project is built on.
- Stéfan van der Walt and Nathaniel Smith, [*A better default colormap for Matplotlib*](https://bids.github.io/colormap/). Where viridis and magma come from.

The [Guide](guide.html) explains how the analyzer applies all this, and why it was built the way it is.
