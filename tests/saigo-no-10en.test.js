'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const asset = file => fs.readFileSync(path.join(__dirname, '..', file));
const read = file => asset(file).toString('utf8');
const folder = 'mv/saigo-no-10en/';
const { songs, base_url } = JSON.parse(read('data/songs.json'));
const song = songs.find(s => s.file === 'saigo_no_10en.mp3');
const page = read(folder + 'index.html');

test('最後の10円 keeps the existing phone recording and adds a single film', () => {
  assert.equal(songs.filter(s => s.title === '最後の10円').length, 1);
  assert.equal(song.playback_type, 'file');
  assert.equal(song.file_url, base_url + '/music/' + song.file);
  assert.equal(song.mv_url, base_url + '/' + folder);
  assert.equal(song.suno_hook_url, undefined);
  assert.equal(createHash('sha256').update(asset('music/' + song.file)).digest('hex'),
    '0771e3487823e0c756bcc01d37889d56689a196db0717d58340ce6c7d98fbb3d');
  assert.ok(page.includes('href="../../?play=saigo_no_10en"'));
  assert.ok(page.includes('href="../../#music-videos"'));
  assert.ok(asset(folder + 'poster.jpg').length > 0);
  assert.ok(asset(folder + 'platform.webp').length > 0);
});

test('the station poster is local and neither playback nor download is preloaded', () => {
  const video = page.match(/<video\b[^>]+>/)[0];
  assert.match(video, /playsinline preload="none"/);
  assert.match(video, /poster="poster.jpg"/);
  assert.doesNotMatch(video, /\bsrc=|autoplay/);
  const start = page.match(/class="start" href="([^"]+)"/)[1];
  assert.equal(new URL(start).pathname, '/mv/saigo-no-10en/saigo-no-10en-1080p-a80a14b03f6d.mp4');
  assert.equal(page.match(/id="direct-video" href="([^"]+)"/)[1], start);
  assert.match(read('mv/downloads.js'), /saigo-no-10en-a80a14b03f6d\.mp4', bytes: 94513361/);
});

test('27 lyric targets match the picture, preserve every sung word and omit effect cues', () => {
  const cues = Array.from(page.matchAll(/data-in="(\d+)" data-out="(\d+)">([^<]+)<\/button>/g),
    ([, start, end, words]) => ({ start: +start, end: +end, words }));
  assert.equal(cues.length, 27);
  const text = song.lyrics_parsed.map(line => line.text).filter(line => !/^(?:…\(|\()/.test(line));
  assert.equal(text.length, 22);
  assert.equal(cues.map(c => c.words).join('').replace(/\s/g, ''), text.join('').replace(/\s/g, ''));
  assert.deepEqual(cues.map(c => c.start), [
    433, 540, 596, 692, 841, 1011, 1152, 1314, 1395, 1544, 1631, 1708, 1952,
    2025, 2106, 2251, 2428, 2503, 2656, 2736, 2886, 2974, 3037, 3156, 3204, 3293, 3350
  ]);
  cues.forEach((cue, i) => {
    assert.ok(cue.start < cue.end && cue.end <= (cues[i + 1]?.start ?? 3859));
  });
  assert.equal(cues.at(-1).end, 3422);
});
