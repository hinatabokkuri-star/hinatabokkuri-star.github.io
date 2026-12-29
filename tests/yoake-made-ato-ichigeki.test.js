'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

const read = name => fs.readFileSync(path.join(__dirname, '..', name));
const home = read('index.html').toString();
const id = 'e7f63841-5920-49cc-b34c-5b0b30e66746';
const hook = 'https://suno.com/@hinatabokkuri/hook/c1f4870a-59bd-405e-9c2e-a80a3d69afe4';
const dir = 'mv/yoake-made-ato-ichigeki/';
const page = read(dir + 'index.html').toString();
const context = { window: {} };
vm.runInNewContext(read('songs.js').toString(), context);
const track = context.window.HB_SONGS.find(s => s.sunoId === id);

test('the instrumental and the ink battle film use the selected orchestral recording', () => {
  const { songs, base_url } = JSON.parse(read('data/songs.json'));
  const matches = songs.filter(s => s.suno_url === 'https://suno.com/song/' + id);
  assert.equal(matches.length, 1);
  const [song] = matches;
  assert.equal(song.title, '夜明けまで、あと一撃（フルオーケストラ版）');
  assert.equal(song.artist, 'HINATABOKKURI');
  assert.equal(song.playback_type, 'suno');
  assert.equal(song.file, 'suno_' + id);
  assert.equal(song.file_url, null);
  assert.equal(song.embed_url, 'https://suno.com/embed/' + id);
  assert.equal(song.instrumental, true);
  assert.deepEqual(song.lyrics_parsed, []);
  assert.equal(track.duration, 96.36);
  assert.equal(track.mv, dir);
  assert.equal(song.mv_url, base_url + '/' + dir);
  assert.equal(song.suno_hook_url, hook);
  assert.equal(songs.filter(s => s.suno_hook_url === hook).length, 1);
  const [jacket, version] = song.cover.split('?v=');
  assert.equal(createHash('sha256').update(read(jacket)).digest('hex').slice(0, 12), version);
  assert.ok(page.includes(song.cover_url));
  assert.ok(page.includes('href="../../?play=' + song.file + '"'));
  assert.ok(page.includes('href="../../#music-videos"'));
  assert.ok(page.includes('href="' + hook + '"'));
  assert.ok(page.includes('墨絵戦闘篇'));
  assert.ok(page.includes('1:36'));
  assert.ok(page.includes('src="poster.jpg"'));
  assert.ok(page.includes('/' + dir + 'dawn.webp'));
  for (const file of ['dawn.webp', 'poster.jpg']) assert.ok(read(dir + file).length > 0);
});

test('the song information panel links to the film without adding a media download', () => {
  const info = {};
  const start = home.indexOf('function renderAbout()');
  const end = home.indexOf('function renderQueue()', start);
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(home.slice(start, end) + '\nrenderAbout();', {
    queue: [track], currentIdx: 0, document: { getElementById: () => info },
  });
  assert.ok(info.innerHTML.includes('href="' + dir + '"'));
  assert.ok(info.innerHTML.includes('https://suno.com/song/' + id));
  assert.doesNotMatch(info.innerHTML, /download|\.mp3|\.mp4/i);
});
