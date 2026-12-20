'use strict';
// Repository checks: the page's scripts exist and parse, the vendored
// bitwrench is the pinned release, and versions agree.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('every script and image the pages reference exists, and scripts parse', () => {
  const html = ['index.html', 'primer.html', 'guide.html'].map(read).join('\n');
  const refs = [...html.matchAll(/(?:src|href)="([^":#]+\.(?:js|svg|png|webmanifest))"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 8);
  for (const r of refs) {
    assert.ok(fs.existsSync(path.join(ROOT, r)), r);
    if (r.endsWith('.js')) new vm.Script(read(r), { filename: r });
  }
});

test('vendored files match vendor/SHA256SUMS; bitwrench is v2.1.17', () => {
  for (const line of read('vendor/SHA256SUMS').trim().split('\n')) {
    const [sum, file] = line.split(/\s+/);
    const got = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'vendor', file))).digest('hex');
    assert.equal(got, sum, file);
  }
  assert.match(read('vendor/bitwrench-lean.umd.min.js').slice(0, 80), /bitwrench-lean v2\.1\.17 /);
  assert.ok(fs.existsSync(path.join(ROOT, 'vendor/bitwrench-LICENSE.txt')));
});

test('the version in package.json is shown everywhere and has a changelog section', () => {
  const { check } = require('../tools/version.cjs');
  const v = JSON.parse(read('package.json')).version;
  assert.deepEqual(check(v), []);
});

test('documentation pages have their Markdown, and every figure they use exists', () => {
  const figures = read('js/figures.js');
  for (const page of ['primer', 'guide']) {
    assert.ok(fs.existsSync(path.join(ROOT, page + '.html')), page + '.html');
    const md = read('docs/' + page + '.md');
    for (const m of md.matchAll(/```figure\n(\w+)\n```/g)) assert.ok(figures.includes('FIGS.' + m[1] + ' = '), 'figure ' + m[1]);
  }
});

test('vendored quikdown matches the pinned release', () => {
  assert.match(read('vendor/quikdown.umd.min.js').slice(0, 200), /@version 1\.3\.8/);
  assert.ok(fs.existsSync(path.join(ROOT, 'vendor/quikdown-LICENSE.txt')));
});

test('no .claude directory is tracked by the ignore rules', () => {
  assert.match(read('.gitignore'), /^\.claude\/$/m);
});
