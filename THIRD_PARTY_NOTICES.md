# Third-party notices

WebAudioSpectrum's own code is under the [MIT licence](LICENSE.txt). The page also contains the components below.

| Component | Licence | Where | Licence text |
|-----------|---------|-------|--------------|
| [bitwrench](https://github.com/deftio/bitwrench) 2.1.17, lean build (`bitwrench-lean.umd.min.js`) | BSD-2-Clause | `vendor/` | `vendor/bitwrench-LICENSE.txt` |
| [quikdown](https://github.com/deftio/quikdown) 1.3.8 (`quikdown.umd.min.js`) | BSD-2-Clause | `vendor/` | `vendor/quikdown-LICENSE.txt` |
| magma, inferno, viridis and plasma colormaps (Stéfan van der Walt and Nathaniel Smith, from matplotlib) | CC0 1.0 (public domain) | colour stops in `js/colormaps.js` | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Pink-noise filter coefficients (Paul Kellet) | Public domain | `js/audio.js` | none required |

## Updating vendored libraries

The vendored file is the one published to npm as `bitwrench@2.1.17`. It was checked byte for byte against the
`v2.1.17` tag of the source repository, and its SHA-256 is recorded in `vendor/SHA256SUMS` (the tests check it).
To upgrade, take `dist/bitwrench-lean.umd.min.js` and `LICENSE.txt` from the new release's npm package, compare them
with the tagged release in the repository, update `vendor/SHA256SUMS`, the version check in `tests/repo.test.js` and
this file, and note it in `CHANGELOG.md`.

quikdown is handled the same way: `quikdown@1.3.8` from npm, checked against the `v1.3.8` tag, checksum in
`vendor/SHA256SUMS`, version check in `tests/repo.test.js`.
