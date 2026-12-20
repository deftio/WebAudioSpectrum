# Contributing

Thanks for helping. Bug reports, measurements that look wrong, browser reports and pull requests are all welcome.

## Before you start

- For anything larger than a small fix, open an issue first so we can agree on the approach.
- Keep the project build-free: plain scripts that load from a `<script>` tag, no bundler, no npm runtime dependencies.
- Third-party code is vendored only after checking its publisher, source repository and release history, with its
  licence alongside it (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). Minified files are accepted only when
  the source they were built from is public and matches.

## Working on it

```sh
python3 -m http.server 8000     # then open http://localhost:8000/
npm test                        # Node 18+, no install needed
```

- Signal processing lives in `js/dsp.js` and has no DOM access, so it can be tested in Node. Add a test in
  `tests/dsp.test.js` for any change to a measurement.
- The interface is built with [bitwrench](https://github.com/deftio/bitwrench) objects in `js/app.js`: handlers in
  `a: {}`, targeted updates with `bw.patch` and `bw.toggleClass`, styles as data in `js/styles.js`.
- Drawing lives in `js/plots.js`. Plots stay dark in both themes.
- Optional: `tools/smoke.cjs` runs every source in headless Chrome and saves screenshots (needs Playwright).

## Documentation and versions

- The Primer and Guide are `docs/primer.md` and `docs/guide.md`. A fence ` ```figure name``` ` inserts a live figure
  from `js/figures.js`.
- The version lives in `package.json` only. Change it with `node tools/version.cjs 1.2.3`, which updates every file
  that shows it; add a `## 1.2.3` section to `CHANGELOG.md`.

## Pull requests

- One topic per pull request, with a short description of what changed and how you checked it (tests, browsers).
- Add a line to `CHANGELOG.md` under the unreleased version.
- Code is MIT-licensed; by contributing you agree your contribution is too.
