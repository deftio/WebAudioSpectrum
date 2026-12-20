/* The version is set in one place, package.json. This script copies it into
 * every file that shows it, and checks the changelog has a section for it.
 *
 *   node tools/version.cjs           # sync files to package.json's version
 *   node tools/version.cjs 1.2.0     # set a new version, then sync
 *   node tools/version.cjs --check   # report files that disagree (exit 1)
 *
 * tests/repo.test.js runs the same check.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SEMVER = /^\d+\.\d+\.\d+$/;

// [file, pattern with the version in group 2, replacement builder]
const TARGETS = [
  ['index.html', /(<span class="was_ver">v)(\d+\.\d+\.\d+)(<\/span>)/g],
  ['index.html', /(WebAudioSpectrum v)(\d+\.\d+\.\d+)( ·)/g],
  ['index.html', /("version": ")(\d+\.\d+\.\d+)(")/g],
  ['primer.html', /(<span class="was_ver">v)(\d+\.\d+\.\d+)(<\/span>)/g],
  ['primer.html', /(WebAudioSpectrum v)(\d+\.\d+\.\d+)( ·)/g],
  ['guide.html', /(<span class="was_ver">v)(\d+\.\d+\.\d+)(<\/span>)/g],
  ['guide.html', /(WebAudioSpectrum v)(\d+\.\d+\.\d+)( ·)/g],
  ['js/app.js', /(var VERSION = ')(\d+\.\d+\.\d+)(')/g],
  ['README.md', /(badge\/version-)(\d+\.\d+\.\d+)(-)/g]
];

function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }

function check(version) {
  const problems = [];
  for (const [file, re] of TARGETS) {
    const found = [...read(file).matchAll(re)].map((m) => m[2]);
    if (!found.length) problems.push(`${file}: no version found for ${re}`);
    for (const v of found) if (v !== version) problems.push(`${file}: ${v} (expected ${version})`);
  }
  if (!new RegExp('^## ' + version.replace(/\./g, '\\.') + '\\b', 'm').test(read('CHANGELOG.md'))) {
    problems.push(`CHANGELOG.md: no "## ${version}" section`);
  }
  return problems;
}

function sync(version) {
  const byFile = {};
  for (const [file, re] of TARGETS) {
    byFile[file] = (byFile[file] || read(file)).replace(re, (m, a, v, b) => a + version + b);
  }
  for (const [file, text] of Object.entries(byFile)) fs.writeFileSync(path.join(ROOT, file), text);
}

module.exports = { check, TARGETS };

if (require.main === module) {
  const pkgPath = path.join(ROOT, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const arg = process.argv[2];
  if (arg === '--check') {
    const p = check(pkg.version);
    console.log(p.length ? p.join('\n') : `all files at ${pkg.version}`);
    process.exit(p.length ? 1 : 0);
  }
  if (arg) {
    if (!SEMVER.test(arg)) { console.error('version must look like 1.2.3'); process.exit(2); }
    pkg.version = arg;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  }
  sync(pkg.version);
  const p = check(pkg.version);
  console.log(`version ${pkg.version} written` + (p.length ? '\n' + p.join('\n') : ''));
}
