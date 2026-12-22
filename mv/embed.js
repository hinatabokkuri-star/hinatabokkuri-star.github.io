// Keep the still frame until the visitor asks to stream the movie.
(() => {
  const player = document.getElementById('mv');
  const start = document.querySelector('.start');
  const direct = document.getElementById('direct-video');
  const error = document.querySelector('.play-error');
  const formats = document.querySelectorAll('.formats a');
  const modified = e => e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;
  let pendingTime = null;

  function play() {
    // Native controls are still available if the browser declines playback.
    player.play().catch(() => {});
  }

  start.setAttribute('role', 'button');
  start.addEventListener('keydown', event => {
    if (event.key !== ' ' || modified(event)) return;
    event.preventDefault();
    start.click();
  });
  start.addEventListener('click', event => {
    if (modified(event)) return;
    event.preventDefault();
    error.hidden = true;
    start.hidden = true;
    player.controls = true;
    player.src = start.href;
    play();
    player.focus({ preventScroll: true });
  });

  player.addEventListener('error', () => {
    pendingTime = null;
    start.hidden = false;
    player.controls = false;
    player.removeAttribute('src');
    player.load();
    error.hidden = false;
    start.focus({ preventScroll: true });
  });

  if (!formats.length) return;

  player.addEventListener('loadedmetadata', () => {
    if (pendingTime && Number.isFinite(player.duration)) {
      player.currentTime = Math.min(pendingTime, player.duration);
    }
  });

  player.addEventListener('seeked', () => {
    // Some media backends report the very first frame after a source change.
    // Give that one failed seek a single retry once the new frame is ready.
    const target = pendingTime;
    pendingTime = null;
    if (target > .25 && player.currentTime < .1) player.currentTime = target;
  });

  function selectFormat(option) {
    const { format, poster } = option.dataset;
    if (player.dataset.format === format) return;
    const keepPlaying = !player.paused && !player.ended;
    const position = pendingTime ?? (player.ended ? 0 : player.currentTime);
    error.hidden = true;
    player.dataset.format = format;
    player.width = format === 'wide' ? 1280 : 720;
    player.height = format === 'wide' ? 720 : 1280;
    player.poster = poster;
    direct.href = start.href = option.href;
    document.querySelector('mv-download').setAttribute('format', format);
    formats.forEach(link => {
      if (link === option) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });

    // Changing the preview alone should not start a download.
    if (player.hasAttribute('src')) {
      pendingTime = position || null;
      player.preload = 'metadata';
      player.src = option.href;
      if (keepPlaying) play();
    }
  }

  const requested = new URL(location.href).searchParams.get('format');
  formats.forEach(option => {
    if (option.dataset.format === requested) selectFormat(option);
    option.addEventListener('click', event => {
      if (modified(event)) return;
      event.preventDefault();
      selectFormat(option);
      const url = new URL(location.href);
      url.searchParams.set('format', option.dataset.format);
      history.replaceState(null, '', url);
    });
  });
})();
