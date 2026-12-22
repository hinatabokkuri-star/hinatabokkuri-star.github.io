'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'mv', file), 'utf8');
const pages = ['hyakki-kage', 'kyoto-north-night', 'like-kawatte-ageru', 'houkago-no-kinchiten'];

test('each MV opens with local scenery, a still frame and a direct playback fallback', () => {
  for (const slug of pages) {
    const html = read(slug + '/index.html');
    const video = html.match(/<video\b[^>]+>/)[0];
    assert.match(video, /playsinline/);
    assert.match(video, /preload="none"/);
    assert.doesNotMatch(video, /src=|autoplay/);
    const poster = video.match(/poster="([^"]+)"/)[1];
    const scene = html.match(/--scene: url\("([^"]+)"\)/)[1];
    assert.ok(scene.startsWith('/mv/' + slug + '/'));
    for (const file of [scene, '/mv/' + slug + '/' + poster]) {
      const asset = fs.statSync(path.join(__dirname, '..', file));
      assert.ok(asset.isFile() && asset.size, file);
    }
    const start = html.match(/class="start" href="([^"]+)"/)[1];
    assert.equal(html.match(/id="direct-video" href="([^"]+)"/)[1], start);
    assert.equal(new URL(start).pathname.split('/')[2], slug);
    assert.ok(html.includes('href="../../?play=' + slug + '"'));
  }
});

test('switching previews is lazy and switching a playing film keeps its place', () => {
  class Element {
    constructor() { this.events = {}; this.dataset = {}; }
    addEventListener(name, callback) { this.events[name] = callback; }
    click() { this.events.click({ preventDefault() {} }); }
    setAttribute(name, value) { this[name] = value; }
    hasAttribute(name) { return name in this; }
    removeAttribute(name) { delete this[name]; }
    focus() {}
    play() { this.paused = false; return Promise.resolve(); }
  }
  const player = new Element();
  Object.assign(player, { dataset: { format: 'vertical' }, paused: true, currentTime: 0, duration: 140 });
  const selectors = ['.start', '.play-error', '#direct-video', 'mv-download'];
  const nodes = Object.fromEntries(selectors.map(name => [name, new Element()]));
  const formats = ['vertical', 'wide'].map(format => Object.assign(new Element(), {
    href: format + '.mp4', dataset: { format, poster: format + '.webp' },
  }));
  const location = { href: 'https://example.org/mv/hyakki-kage/?format=wide' };
  vm.runInNewContext(read('embed.js'), {
    location, URL, history: { replaceState(_state, _title, url) { location.href = url.href; } },
    document: {
      getElementById: id => id === 'mv' ? player : nodes['#' + id],
      querySelector: name => nodes[name],
      querySelectorAll: () => formats,
    },
  });
  assert.equal(player.poster, 'wide.webp');
  assert.equal(player.src, undefined);
  formats[0].click();
  assert.equal(player.poster, 'vertical.webp');
  assert.equal(player.src, undefined);
  nodes['.start'].click();
  assert.equal(player.src, 'vertical.mp4');
  assert.ok(player.controls);
  player.currentTime = 12;
  formats[1].click();
  assert.equal(player.src, 'wide.mp4');
  assert.equal(nodes['#direct-video'].href, player.src);
  assert.equal(nodes['mv-download'].format, 'wide');
  player.currentTime = 0;
  player.events.loadedmetadata();
  assert.equal(player.currentTime, 12);
  player.currentTime = 0;
  player.events.seeked();
  assert.equal(player.currentTime, 12);
  player.currentTime = 0;
  player.events.seeked();
  assert.equal(player.currentTime, 0);
});
