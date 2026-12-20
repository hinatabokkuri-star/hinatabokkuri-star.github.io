(() => {
  const song = window.HB_SONGS?.find(item => item.mv === 'mv/yoteigai-no-ao/');
  const root = document.querySelector('main');
  const sheet = document.getElementById('lyrics');
  const video = document.getElementById('film');
  const startFilm = document.querySelector('.start');
  // The cover remains a local still until a deliberate play or lyric seek.
  function nativeControls() {
    startFilm.hidden = true;
    video.controls = true;
  }
  video.addEventListener('play', nativeControls, { once: true });
  video.addEventListener('error', nativeControls, { once: true });
  if (video.paused && !video.error) {
    video.controls = false;
    startFilm.hidden = false;
    startFilm.addEventListener('click', () => {
      nativeControls();
      video.play().catch(nativeControls);
    }, { once: true });
  }
  const lines = document.getElementById('lines');
  const show = document.querySelector('.words');
  const hide = document.querySelector('.dismiss');
  const guide = sheet.querySelector('.guide');
  const originalHint = guide.textContent;
  const cues = [];
  const breaks = new Set();
  let lineCount = 0;
  for (const line of (song?.lyricsText || '').split('\n')) {
    if (line.trim()) lineCount++;
    else breaks.add(lineCount);
  }
  for (const row of (song?.lyrics || '').split('\n')) {
    const match = row.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.+)$/);
    if (!match) continue;
    // Match the 24 fps burn-in, with no changes to the source LRC.
    const start = Math.round((Number(match[1]) * 60 + Number(match[2])) * 24);
    const end = Math.round(song.lyricsEnds[cues.length] * 24);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = match[3];
    if (breaks.has(cues.length)) button.className = 'break';
    button.addEventListener('click', async () => {
      holdUntil = 0;
      guide.textContent = originalHint;
      try {
        video.currentTime = (start + 0.02) / 24;
        refresh(true);
        await video.play();
      } catch (error) {
        if (error.name !== 'AbortError') guide.textContent = '動画の再生ボタンを押してください';
      }
    });
    lines.append(button);
    cues.push({ start, end, button });
  }
  if (!cues.length) { show.hidden = true; return; }
  let current = -1;
  let holdUntil = 0;
  function refresh(force = false) {
    if (sheet.hidden) return;
    const time = Math.floor(video.currentTime * 24 + 0.0001);
    const next = cues.findIndex(cue => time >= cue.start && time < cue.end);
    if (!force && next === current) return;
    cues[current]?.button.removeAttribute('aria-current');
    current = next;
    if (next < 0) return;
    const button = cues[next].button;
    button.setAttribute('aria-current', 'true');
    if (performance.now() > holdUntil) {
      const y = button.getBoundingClientRect().top - lines.getBoundingClientRect().top;
      lines.scrollTop += y - (lines.clientHeight - button.offsetHeight) / 2;
    }
  }
  for (const name of ['pointerdown', 'wheel', 'keydown']) {
    lines.addEventListener(name, () => { holdUntil = performance.now() + 4500; }, { passive: true });
  }
  for (const name of ['timeupdate', 'seeking', 'seeked', 'ended']) {
    video.addEventListener(name, () => refresh());
  }
  let tick = 0;
  function followPlayback() {
    if (tick) cancelAnimationFrame(tick);
    tick = 0;
    if (sheet.hidden || video.paused || video.ended) return;
    refresh();
    tick = requestAnimationFrame(followPlayback);
  }
  video.addEventListener('play', followPlayback);
  function toggle(open) {
    root.classList.toggle('reading', open);
    sheet.hidden = !open;
    followPlayback();
    show.setAttribute('aria-expanded', String(open));
    (open ? hide : show).focus({ preventScroll: true });
    if (open) {
      holdUntil = 0;
      if (video.currentTime * 24 < cues[0].start) lines.scrollTop = 0;
      refresh(true);
    }
  }
  show.addEventListener('click', () => toggle(true));
  hide.addEventListener('click', () => toggle(false));
  document.addEventListener('keydown', event => {
    if (!sheet.hidden && event.key === 'Escape') toggle(false);
  });
})();
