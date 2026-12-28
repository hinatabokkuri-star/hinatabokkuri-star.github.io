'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const catalog = JSON.parse(read('data/songs.json')).songs;
const matches = catalog.filter(item => item.file === 'herakyun.mp3');
const song = matches[0];
const page = read('mv/herakyun/index.html');

test('ヘラきゅん！ uses the selected Suno take, not the earlier recording', () => {
  assert.equal(matches.length, 1);
  assert.equal(song.title, 'ヘラきゅん！');
  assert.equal(song.artist, 'HINATABOKKURI');
  assert.equal(song.playback_type, 'suno');
  assert.equal(song.file_url, null);
  assert.equal(song.suno_url, 'https://suno.com/song/c06043a7-6d82-402c-ae82-b7840a5e973a');
  assert.equal(song.embed_url, song.suno_url.replace('/song/', '/embed/'));
  assert.equal(new URL(song.mv_url).pathname, '/mv/herakyun/');
  assert.ok(page.includes(song.cover_url));
  assert.ok(catalog.some(item => item.file === 'yami_doki.mp3' && item.title === '病みDOKI'));
});

test('the song leaves both the opening and the dialogue breaks clear', () => {
  const words = song.lyrics_parsed;
  assert.equal(words.length, 45);
  assert.deepEqual(words.map(line => line.text), song.lyrics_text.split('\n').filter(Boolean));
  assert.equal(words[0].end, 1.551);
  assert.equal(words[1].time, 17.882);
  assert.equal(words[32].end, 113.278);
  assert.equal(words[33].time, 122.578);
  assert.equal(words[43].end, 179.062);
  assert.match(song.lyrics_lrc, /\[02:59\.062\]\n/);
  assert.doesNotMatch(song.lyrics_text, /半拍フライング/);
  for (const [index, cue] of words.entries()) {
    assert.ok(cue.time < cue.end && cue.end <= 193.4);
    if (index) assert.ok(words[index - 1].end <= cue.time + 1e-6);
  }
});

test('the film opens on a local poster and starts on the selected 24 fps subtitle', () => {
  assert.match(page, /<title>ヘラきゅん！ .*11\.ai<\/title>/);
  const video = page.match(/<video\b[^>]+>/)[0];
  assert.match(video, /preload="none"/);
  assert.doesNotMatch(video, /src=|autoplay/);
  assert.match(page, /\.\.\/embed\.js/);
  const nodes = {};
  class Node {
    constructor() {
      this.children = [];
      this.events = {};
      this.dataset = {};
      this.classList = { toggle() {} };
      this.offsetTop = this.offsetHeight = this.currentTime = 0;
      this.paused = true;
    }
    addEventListener(name, callback) { this.events[name] = callback; }
    append(node) { this.children.push(node); }
    click() { this.events.click(); }
    hasAttribute(key) { return key in this; }
    setAttribute(key, value) { this[key] = value; }
    removeAttribute(key) { delete this[key]; }
    focus() {}
    getBoundingClientRect() { return { top: 0 }; }
    play() { this.paused = false; return Promise.resolve(); }
  }
  const get = key => nodes[key] ??= new Node();
  const document = {
    getElementById: get, querySelector: get, createElement: () => new Node(), addEventListener() {},
  };
  const film = get('mv');
  let starts = 0;
  get('.start').addEventListener('click', () => { starts++; film.src = 'video'; });
  vm.runInNewContext(read('mv/herakyun/lyrics.js'), {
    document, cancelAnimationFrame() {}, requestAnimationFrame() {}, performance: { now: () => 1 },
  });
  get('.words').click();
  assert.equal(starts, 0);
  const buttons = get('lines').children;
  assert.equal(buttons.length, 67);
  assert.equal(buttons.filter(b => b.dataset.part === 'him').length, 11);
  let previous = -1;
  for (const button of buttons) {
    button.click();
    assert.ok(film.currentTime > previous && film.currentTime < 193.4);
    previous = film.currentTime;
    assert.equal(button['aria-current'], 'true');
    assert.equal(buttons.filter(b => b['aria-current']).length, 1);
  }
  buttons[1].click();
  assert.equal(Math.floor(film.currentTime * 24), 48);
  assert.equal(starts, 1);
  film.currentTime = 9;
  film.events.timeupdate();
  assert.ok(!buttons.some(b => b['aria-current']));
  get('.dismiss').click();
  assert.ok(get('lyrics').hidden);
});
