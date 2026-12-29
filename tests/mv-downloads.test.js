'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const home = read('index.html');
const songs = JSON.parse(read('data/songs.json')).songs;
let Download;
class Element {
  constructor() { this.attrs = {}; this.children = []; }
  getAttribute(name) { return this.attrs[name] ?? null; }
  setAttribute(name, value) { this.attrs[name] = value; }
  replaceChildren() { this.children = []; }
  append(...nodes) { this.children.push(...nodes); }
}
vm.runInNewContext(read('mv/downloads.js'), {
  HTMLElement: Element,
  document: { createElement: () => new Element() },
  customElements: { define(name, ctor) { assert.equal(name, 'mv-download'); Download = ctor; } },
});

test('only self-hosted MV cards and players offer the matching downloads', () => {
  const cards = [...home.matchAll(/<article class="mv-card">([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length, songs.filter(s => s.mv_url).length);
  assert.ok(cards.length > 0);
  const embeds = [...home.matchAll(/<div class="mv-card" data-yt=.*?^    <\/div>/gms)];
  assert.ok(embeds.length > 0);
  for (const [card] of embeds) assert.doesNotMatch(card, /mv-download/);
  for (const song of songs.filter(s => !s.mv_url || s.suno_hook_url)) {
    const item = new Download();
    item.setAttribute('track', song.file.replace(/\.mp3$/, ''));
    item.connectedCallback();
    assert.equal(item.children.length, 0, song.title);
  }
  const links = new Set();
  const visited = new Set();
  for (const [, html] of cards) {
    const [, dir] = html.match(/class="mv-card-link" href="(mv\/[^"]+\/)"/);
    const song = songs.find(s => s.mv_url && new URL(s.mv_url).pathname === '/' + dir);
    assert.ok(song && !visited.has(dir), dir);
    visited.add(dir);
    const page = read(dir + 'index.html');
    if (song.suno_hook_url) {
      assert.match(song.suno_hook_url, /^https:\/\/suno\.com\/@hinatabokkuri\/hook\/[a-f0-9-]{36}$/);
      for (const view of [html, page]) {
        assert.ok(view.includes('href="' + song.suno_hook_url + '"'), dir);
        assert.doesNotMatch(view, /mv-download|\.mp4\b|<iframe\b|<video\b|\sdownload\b/);
      }
      continue;
    }
    const [, track] = html.match(/<\/a>\s*<mv-download track="([^"]+)"/);
    assert.equal(song.file, track + '.mp3');
    assert.ok(html.includes(song.title), track);
    const item = new Download();
    item.setAttribute('track', track);
    item.connectedCallback();
    assert.ok(item.children.length, track);
    for (const a of item.children) {
      assert.ok(a.download.startsWith(song.title) && a.download.endsWith('.mp4'));
      assert.match(a.href, /^https:\/\/[^/]+\/downloads\/mv\/[\w-]+-[a-f0-9]{12}\.mp4$/);
      assert.match(a.title, /[1-9]\d* MB/);
      assert.ok(!links.has(a.href), a.href);
      links.add(a.href);
    }
    assert.ok(page.includes('<mv-download track="' + track + '"'));
    assert.match(page, /src="\.\.\/downloads\.js\?v=\d+"/);
    for (const [, hash] of page.matchAll(/-([a-f0-9]{10,12})\.mp4/g)) {
      assert.ok(item.children.some(link => link.href.includes(hash)), dir + hash);
    }
  }
});

test('changing formats replaces the download, and unknown selections never reuse a previous track', () => {
  const item = new Download();
  item.setAttribute('track', 'hyakki-kage');
  item.connectedCallback();
  assert.equal(item.children.length, 2);
  item.isConnected = true;
  for (const [next, suffix] of [['wide', '横版'], ['vertical', '縦版'], ['wide', '横版']]) {
    const prev = item.getAttribute('format');
    item.setAttribute('format', next);
    item.attributeChangedCallback('format', prev, next);
    assert.equal(item.children.length, 1);
    assert.ok(item.children[0].download.endsWith(suffix + '.mp4'));
    assert.ok(item.children[0].href.includes('-' + next + '-'));
  }
  item.setAttribute('track', 'unlisted');
  item.attributeChangedCallback('track', 'hyakki-kage', 'unlisted');
  assert.equal(item.children.length, 0);
});
