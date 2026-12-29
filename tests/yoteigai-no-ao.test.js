'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const context = { window: {} };
vm.runInNewContext(read('songs.js'), context);
const slug = 'yoteigai-no-ao';
const id = 'df55ee90-f673-4c6e-8280-0050f66b2a32';
const track = context.window.HB_SONGS.find(t => t.sunoId === id);
const exported = JSON.parse(read('data/songs.json')).songs.find(t => t.file === slug + '.mp3');

test('the selected take plays the approved volume-corrected master directly', () => {
  assert.equal(track.playback, 'file');
  assert.equal(track.title, '予定外の青');
  assert.equal(track.artist, 'ひなたぼっくり');
  assert.equal(track.duration, 256.64);
  assert.equal(exported.playback_type, 'file');
  assert.equal(exported.file_url, 'https://hinatabokkuri-star.github.io/music/' + track.file);
  assert.equal(exported.suno_url, 'https://suno.com/song/' + id);
  assert.equal(exported.embed_url, undefined);
  const mp3 = fs.readFileSync(path.join(__dirname, '..', 'music', track.file));
  assert.equal(createHash('sha256').update(mp3).digest('hex'), 'd6de7bda7b1ff61b5394329b82cb08da21654ac6086e7d705784759a0ef29d14');
  assert.equal(track.mv, 'mv/' + slug + '/');
  assert.equal(exported.lyrics_text, track.lyricsText);
  assert.equal(exported.cover, track.cover);
  assert.ok(fs.statSync(path.join(__dirname, '..', track.cover.split('?')[0])).size > 0);
});

test('the 60 timed lines cover the original text, including the three choruses and pauses', () => {
  const cues = exported.lyrics_parsed;
  assert.equal(cues.length, 60);
  assert.deepEqual(cues.map(c => c.text), track.lyricsText.split('\n').filter(Boolean));
  cues.forEach((cue, i) => {
    assert.ok(cue.time >= 0 && cue.time < cue.end && cue.end <= track.duration);
    assert.ok(!i || cue.time + 1e-6 >= cues[i - 1].end);
    assert.equal(cue.end, track.lyricsEnds[i]);
  });
  assert.equal(cues.filter(c => c.text === '予定外の青へ飛び込もう').length, 3);
  assert.equal(cues[1].end, 18.8);
  assert.equal(cues[21].end, 94.45);
  assert.ok(cues[22].time - cues[21].end > 6);
  assert.equal(cues[41].end, 171.7);
  assert.equal(cues.at(-1).end, 242.684);
  assert.match(track.lyrics, /\[01:34\.450\]\n/);
});

test('MV and song player use the same data revision and distinct inline and download keys', () => {
  const home = read('index.html');
  const mv = read(track.mv + 'index.html');
  const rev = home.match(/src="songs\.js\?v=([^"]+)"/)[1];
  assert.ok(mv.includes('../../songs.js?v=' + rev));
  assert.ok(mv.includes('../../?play=' + slug));
  assert.match(mv, /<video[^>]+controls[^>]+playsinline[^>]+preload="none"[^>]+poster="glance.webp"/);
  const hash = mv.match(/yoteigai-no-ao-1080p-([a-f0-9]{12})\.mp4/)[1];
  assert.ok(read('mv/downloads.js').includes(slug + '-' + hash + '.mp4'));
  assert.ok(!mv.includes('downloads/mv/'));
});
