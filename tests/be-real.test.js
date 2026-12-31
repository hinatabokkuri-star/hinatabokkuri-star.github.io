'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file));
const source = { window: {} };
vm.runInNewContext(read('songs.js').toString(), source);
const tracks = source.window.HB_SONGS;
const id = '4bd676cd-fe67-4313-bce2-7bd113385618';
const track = tracks.find(t => t.sunoId === id);
const { songs } = JSON.parse(read('data/songs.json'));
const info = songs.find(t => t.file === 'suno_' + id);
const home = read('index.html').toString();

test('Be Real has one canonical recording, one jacket and an official player', () => {
  assert.equal(tracks.filter(t => t.title === 'Be Real').length, 1);
  assert.equal(songs.filter(t => t.title === 'Be Real').length, 1);
  assert.equal(track.title, 'Be Real');
  assert.equal(track.artist, 'HINATABOKKURI');
  assert.equal(track.duration, 169.781);
  assert.equal(track.bpm, 129);
  assert.equal(track.file, info.file);
  assert.equal(info.file_url, null);
  assert.equal(info.playback_type, 'suno');
  assert.equal(info.suno_url, 'https://suno.com/song/' + id);
  assert.equal(info.embed_url, 'https://suno.com/embed/' + id);
  assert.ok(info.comment.includes('入社三日目'));
  assert.ok(info.comment.includes('撮らないで'));
  const [cover, hash] = info.cover.split('?v=');
  assert.equal(cover, 'covers/be-real.jpg');
  assert.equal(createHash('sha256').update(read(cover)).digest('hex').slice(0, 12), hash);
  for (const asset of ['music/be_real.mp3', 'covers/be_real.jpg']) {
    assert.equal(fs.existsSync(path.join(root, asset)), false);
    assert.ok(read('sw.js').toString().includes("cache.delete('/" + asset + "'"));
  }
  assert.ok(!songs.some(s => s.file === 'be_real.mp3'));
  assert.doesNotMatch(JSON.stringify(info), /\/visual\/|\/create\/|\.mp[34]\b|[?&]signature=/i);
  if (info.suno_hook_url) assert.match(info.suno_hook_url, /^https:\/\/suno\.com\/@hinatabokkuri\/hook\/[a-f0-9-]{36}$/);
});

test('Be Real retains all 48 displayed lines and their measured breaks', () => {
  const lines = info.lyrics_parsed;
  assert.equal(lines.length, 48);
  assert.equal(track.lyricsText, info.lyrics_text);
  assert.deepEqual(lines.map(l => l.text), track.lyricsText.split(/\n+/));
  assert.equal(lines[4].text, '入って三日目 ちょっと出来る男');
  assert.equal(lines[4].time, 8.87);
  assert.equal(lines[33].end, 104.521);
  assert.equal(lines[34].time, 122.765);
  assert.equal(lines.at(-1).text, 'さあ 撮影タイムだ！');
  assert.equal(lines.at(-1).end, 164.968);
  lines.forEach(({ time, end }, i) => {
    assert.ok(time >= 0 && end > time && end <= track.duration);
    if (i) assert.ok(time + 1e-9 >= lines[i - 1].end);
  });
});

test('both current and prior Be Real share links play the same approved track', () => {
  const key = 'const basename = new URLSearchParams(location.search)';
  const snippet = home.slice(home.lastIndexOf('(() => {', home.indexOf(key)), home.indexOf('// Debug:', home.indexOf(key)));
  function opened(file) {
    let played;
    const state = {
      URLSearchParams, location: { search: '?play=' + file }, SONGS: tracks,
      queue: [], currentIdx: -1, setTimeout: f => f(),
      playCurrent() { played = state.queue[state.currentIdx]; },
    };
    vm.runInNewContext(snippet, state);
    return played;
  }
  assert.equal(opened('be_real'), track);
  assert.equal(opened(track.file), track);
  assert.equal(opened('no-such-key'), undefined);
  assert.equal(opened('yukinosoko')?.file, 'yukinosoko.mp3');
});
