'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { buildCues, toLRC } = require('../scripts/suno_alignment_to_lrc');

test('maps repeated lyrics in order and retains instrumental gaps without inventing times', () => {
  const prompt = '[Intro]\n風の中\n[Interlude]\n風の中';
  const words = [
    { word: '[Intro]\n風の', start_s: 10, end_s: 11 },
    { word: '中', start_s: 11, end_s: 12 },
    { word: '\n[Interlude]\n風の', start_s: 30, end_s: 31 },
    { word: '中', start_s: 31, end_s: 32 },
  ];
  assert.deepEqual(buildCues(prompt, words, 40), [
    { time: 10, end: 12, text: '風の中' },
    { time: 30, end: 32, text: '風の中' },
  ]);
  assert.equal(toLRC(buildCues(prompt, words, 40)), '[0:10.000]風の中\n[0:30.000]風の中');
});

test('rejects mismatched text, failed alignment and overlapping timings', () => {
  assert.throws(() => buildCues('風', [{ word: '空', start_s: 1, end_s: 2 }], 10), /match/);
  assert.throws(() => buildCues('風', [{ word: '風', start_s: 1, end_s: 2, success: false }], 10), /Unusable/);
  assert.throws(() => buildCues('風\n空', [
    { word: '風', start_s: 1, end_s: 4 },
    { word: '\n空', start_s: 3, end_s: 5 },
  ], 10), /overlap/);
});

test('reviewed token omissions keep the full original text and use remaining measured timestamps', () => {
  assert.deepEqual(buildCues('風の中', [
    { word: '風', start_s: 1, end_s: 9 },
    { word: 'の', start_s: 10, end_s: 11 },
    { word: '中', start_s: 11, end_s: 12 },
  ], 20, [0]), [{ time: 10, end: 12, text: '風の中' }]);
});

test('published song covers all 76 original lines with bounded cues and distinct repeated choruses', () => {
  const root = path.join(__dirname, '..');
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'songs.js'), 'utf8'), context);
  const song = context.window.HB_SONGS.find(song => song.sunoId === '5af0c312-53e0-4ad1-a153-68d13bef02c6');
  const original = JSON.parse(fs.readFileSync(path.join(root, 'data/suno-test-lyrics.json'), 'utf8')).prompt
    .split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('['));
  const lyrics = song.lyrics.split('\n').map(line => {
    const match = line.match(/^\[(\d+):(\d+\.\d+)\](.*)$/);
    assert.ok(match, 'Every line has a real timestamp');
    return { time: Number(match[1]) * 60 + Number(match[2]), text: match[3] };
  });
  assert.equal(lyrics.length, 76);
  assert.deepEqual(lyrics.map(line => line.text), original);
  assert.equal(song.lyricsEnds.length, 76);
  lyrics.forEach((line, index) => {
    assert.ok(line.time >= 0 && song.lyricsEnds[index] >= line.time && song.lyricsEnds[index] <= song.duration);
    if (index) assert.ok(line.time >= song.lyricsEnds[index - 1]);
  });
  const chorus = lyrics.filter(line => line.text === 'ひと駅ぶんの　逃避行');
  assert.deepEqual(chorus.map(line => Number(line.time.toFixed(3))), [64.787, 144.176, 256.915, 282.287]);
  assert.ok(lyrics[20].time - song.lyricsEnds[19] > 10);
  assert.ok(lyrics[40].time - song.lyricsEnds[39] > 10);
});

test('the lyric card holds through breathing pauses and clears for real instrumental gaps', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const updater = html.slice(html.indexOf('function updateLyric(t) {'), html.indexOf('// Search input'));
  const song = JSON.parse(fs.readFileSync(path.join(root, 'data/songs.json'), 'utf8')).songs
    .find(song => song.suno_url === 'https://suno.com/song/5af0c312-53e0-4ad1-a153-68d13bef02c6');
  const nodes = song.lyrics_parsed.map(() => ({
    classes: new Set(),
    classList: { toggle() {} }, setAttribute() {}, removeAttribute() {},
  }));
  nodes.forEach(node => {
    node.classList.toggle = (name, on) => on ? node.classes.add(name) : node.classes.delete(name);
  });
  const player = { connected: true };
  const context = {
    parsedLyrics: song.lyrics_parsed, audio: player, sunoAudio: player,
    npLyricInline: {}, npLyricsFull: { querySelectorAll: () => nodes },
    np: { classList: { contains: () => false } }, renderRuby: text => text,
    lastLyricIndex: -2, lyricAutoScrollPaused: false,
  };
  vm.createContext(context);
  vm.runInContext(updater, context);
  context.updateLyric(266.8);
  assert.equal(nodes.findIndex(node => node.classes.has('active')), 62);
  context.updateLyric(95);
  assert.equal(nodes.findIndex(node => node.classes.has('active')), -1);
  assert.equal(context.npLyricInline.innerHTML, '♪ 間奏');
  context.updateLyric(318);
  assert.equal(nodes.findIndex(node => node.classes.has('active')), -1);
  assert.equal(context.npLyricInline.innerHTML, '♪ 後奏');
});

test('timed blank LRC lines release the highlight without adding a lyric or shifting later cues', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const parser = html.slice(html.indexOf('function parseLRC('), html.indexOf('const grid = document.getElementById'));
  const updater = html.slice(html.indexOf('function updateLyric(t) {'), html.indexOf('// Search input'));
  const ctx = {
    npLyricsFull: { querySelectorAll: () => [] }, npLyricInline: {},
    np: { classList: { contains: () => false } }, audio: {}, sunoAudio: {},
    renderRuby: text => text, lastLyricIndex: -2,
  };
  vm.runInNewContext(parser + updater, ctx);
  ctx.parsedLyrics = ctx.parseLRC(
    '[00:00.00]\n[01:45.87]はじめて　コメントが返ってきた\n[01:49.17]\n[01:50.32]よくないよ\n[01:51.32]じゃあ、かわってあげる',
    [109.172, 111.287, 114.015]
  );
  assert.equal(ctx.parsedLyrics.length, 3);
  assert.equal(ctx.parsedLyrics[1].end, 111.287);
  for (const [time, text] of [[109, 'はじめて　コメントが返ってきた'], [109.7, '♪ 間奏'],
    [110.5, 'よくないよ'], [111.3, 'よくないよ'], [112, 'じゃあ、かわってあげる'], [115, '♪ 後奏']]) {
    ctx.updateLyric(time);
    assert.equal(ctx.npLyricInline.innerHTML, text);
  }
});

test('放課後の近地点 keeps the tap exchange clear between the two sung passages', () => {
  const root = path.join(__dirname, '..');
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'songs.js'), 'utf8'), context);
  const song = context.window.HB_SONGS.find(item => item.file === 'houkago-no-kinchiten.mp3');
  const published = JSON.parse(fs.readFileSync(path.join(root, 'data/songs.json'), 'utf8'))
    .songs.find(item => item.file === song.file);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const parser = html.slice(html.indexOf('function parseLRC('), html.indexOf('const grid = document.getElementById'));
  vm.runInNewContext(parser, context);
  const cues = context.parseLRC(song.lyrics, song.lyricsEnds);
  assert.equal(cues.length, 50);
  assert.equal(published.lyrics_parsed.length, cues.length);
  cues.forEach(({ time, text, end }, i) => {
    assert.deepEqual(published.lyrics_parsed[i], { time, text, end });
    assert.ok(time >= 0 && time < end && end <= song.duration);
    if (i) assert.ok(time >= cues[i - 1].end - 1e-6);
  });
  assert.equal(cues[37].text, '指がきみを呼ぶ');
  assert.equal(cues[37].clearAt, 124.096);
  assert.equal(cues[38].time, 138.189);
  assert.equal(cues[38].text, '会いたい　会いたい　ああ　いたんだ');
  assert.equal(cues.at(-1).clearAt, 174.05);
});
