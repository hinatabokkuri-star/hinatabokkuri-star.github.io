'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

const read = name => fs.readFileSync(path.join(__dirname, '..', name));
const id = 'dcc866ff-c508-445a-91c7-aa59b56f69be';
const dir = 'mv/zero-relay/';
const hook = 'https://suno.com/@hinatabokkuri/hook/4065bbdd-8182-4e0e-8057-443cfffb956b';
const context = { window: {} };
vm.runInNewContext(read('songs.js').toString(), context);
const tracks = context.window.HB_SONGS;
const entry = tracks.find(s => s.sunoId === id);
const { songs, base_url } = JSON.parse(read('data/songs.json'));
const info = songs.find(s => s.file === 'suno_' + id);
const home = read('index.html').toString();
const page = read(dir + 'index.html').toString();

test('zero-relay uses a single song and a separate public Hook', () => {
  assert.equal(tracks.filter(s => s.sunoId === id).length, 1);
  assert.equal(entry.title, '0時リレー');
  assert.equal(entry.artist, 'HINATABOKKURI');
  assert.equal(entry.duration, 219.2);
  assert.equal(entry.bpm, 133.3);
  assert.equal(entry.mv, dir);
  assert.equal(entry.sunoHook, hook);
  assert.equal(info.file_url, null);
  assert.equal(info.playback_type, 'suno');
  assert.equal(info.suno_url, 'https://suno.com/song/' + id);
  assert.equal(info.embed_url, 'https://suno.com/embed/' + id);
  assert.equal(info.mv_url, base_url + '/' + dir);
  assert.equal(info.suno_hook_url, hook);
  assert.equal(songs.filter(s => s.suno_hook_url === hook).length, 1);
  const [cover, rev] = info.cover.split('?v=');
  assert.equal(createHash('sha256').update(read(cover)).digest('hex').slice(0, 12), rev);
  assert.ok(page.includes(info.cover_url));
});

test('all 50 sung lines retain their measured boundaries and final line', () => {
  const lyrics = info.lyrics_parsed;
  assert.equal(lyrics.length, 50);
  assert.deepEqual(lyrics.map(l => l.text), entry.lyricsText.split(/\n+/));
  assert.equal(info.lyrics_text, entry.lyricsText);
  assert.equal(lyrics[0].time, 7.647);
  assert.equal(lyrics.at(-1).end, 211.388);
  assert.equal(lyrics.filter(l => l.text === 'ペンは　二行目で　弾んでる').length, 1);
  assert.equal(lyrics.at(-1).time, 206.879);
  assert.equal(lyrics.at(-1).text, 'ペンは　二行目で　弾んでる');
  assert.equal(lyrics.filter(l => l.text === 'Pass it on').length, 3);
  assert.ok(page.includes('ひなたぼっくり'));
  lyrics.forEach(({ time, end }, i) => {
    assert.ok(time >= 0 && time < end && end <= entry.duration);
    assert.equal(end, entry.lyricsEnds[i]);
    if (i) assert.ok(time + 1e-9 >= lyrics[i - 1].end);
  });
});

test('the card, film page and song player are connected without a media download', () => {
  const cards = [...home.matchAll(/<article class="mv-card">([\s\S]*?)<\/article>/g)]
    .map(match => match[1]).filter(c => c.includes('href="' + dir + '"'));
  assert.equal(cards.length, 1);
  for (const html of [cards[0], page]) {
    assert.ok(html.includes('href="' + hook + '"'));
    assert.ok(html.includes('SunoでMVを観る'));
    assert.ok(html.includes('3:39'));
    assert.doesNotMatch(html, /\.mp[34]\b|<video|<iframe|download|[?&]signature=|\/create\/|\/visuals\//i);
  }
  assert.ok(page.includes('href="../../#music-videos"'));
  assert.ok(page.includes('href="../../?play=suno_' + id + '"'));
  assert.ok(page.includes('src="poster.jpg"'));
  assert.ok(page.includes('/' + dir + 'globe.webp'));
  for (const name of ['poster.jpg', 'globe.webp']) assert.ok(read(dir + name).length);
  const start = home.indexOf('function renderAbout()');
  const end = home.indexOf('function renderQueue()', start);
  const panel = {};
  vm.runInNewContext(home.slice(start, end) + '\nrenderAbout();', {
    queue: [entry], currentIdx: 0, document: { getElementById: () => panel },
  });
  assert.ok(panel.innerHTML.includes('href="' + dir + '"'));
  assert.ok(panel.innerHTML.includes(info.suno_url));
  assert.doesNotMatch(panel.innerHTML, /download|\.mp[34]/i);
});

test('the standalone lyric sheet shows the same verses without starting playback', () => {
  const rev = home.match(/src="songs\.js\?v=([^"]+)"/)[1];
  assert.ok(page.includes('../../songs.js?v=' + rev));
  assert.ok(page.includes('aria-controls="lyrics" hidden'));
  assert.ok(page.includes('<form method="dialog">'));
  const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
  function openPage(list) {
    const title = {}, lines = {};
    const sheet = {
      querySelector: selector => selector === '.verses' && lines,
      showModal() { this.open = true; },
    };
    const button = {
      hidden: true,
      addEventListener(event, callback) { this[event] = callback; },
    };
    const document = {
      addEventListener(event, callback) { assert.equal(event, 'DOMContentLoaded'); callback(); },
      getElementById: id => ({ lyrics: sheet, 'lyric-title': title })[id],
      querySelector: selector => selector === '.words' && button,
    };
    vm.runInNewContext(script, { document, window: { HB_SONGS: list } });
    return { sheet, title, lines, button };
  }
  assert.equal(openPage(undefined).button.hidden, true);
  assert.equal(openPage(tracks.filter(s => s !== entry)).button.hidden, true);
  const { sheet, title, lines, button } = openPage(tracks);
  assert.equal(button.hidden, false);
  assert.ok(!sheet.open);
  button.click();
  assert.ok(sheet.open);
  assert.equal(title.textContent, info.title);
  assert.equal(lines.textContent, info.lyrics_text);
});
