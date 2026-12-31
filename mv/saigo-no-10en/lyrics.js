// Frame numbers are from the approved 24 fps picture. Keep the album LRC intact.
(() => {
  const main = document.querySelector('main');
  const video = document.getElementById('mv');
  const start = document.querySelector('.start');
  const toggle = document.querySelector('.words');
  const sheet = document.getElementById('lyrics');
  const scroll = sheet.querySelector('ol');
  const lines = Array.from(scroll.querySelectorAll('button[data-in]'));
  const fps = 24;
  let current, pending, raf, manualUntil = 0;

  function update(force = false) {
    if (sheet.hidden) return;
    const frame = Math.floor(video.currentTime * fps + 0.0001);
    const next = lines.find(b => frame >= +b.dataset.in && frame < +b.dataset.out);
    if (next === current && !force) return;
    current?.removeAttribute('aria-current');
    current = next;
    if (!current) return;
    current.setAttribute('aria-current', 'true');
    if (performance.now() >= manualUntil) {
      const top = current.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
      scroll.scrollTop += top - (scroll.clientHeight - current.offsetHeight) / 2;
    }
  }
  function tick() {
    cancelAnimationFrame(raf);
    update();
    if (!sheet.hidden && !video.paused && !video.ended) raf = requestAnimationFrame(tick);
  }
  function seek() {
    if (pending === undefined || video.readyState < 1) return;
    video.currentTime = pending;
    pending = undefined;
    update(true);
  }
  video.addEventListener('loadedmetadata', seek);
  video.addEventListener('error', () => { pending = undefined; });
  for (const event of ['play', 'pause', 'seeked', 'ended']) video.addEventListener(event, tick);
  for (const event of ['wheel', 'pointerdown', 'keydown']) {
    scroll.addEventListener(event, () => { manualUntil = performance.now() + 4500; }, { passive: true });
  }
  for (const button of lines) {
    button.addEventListener('click', () => {
      manualUntil = 0;
      pending = (+button.dataset.in + .04) / fps;
      if (!video.hasAttribute('src')) {
        start.click();
        button.focus({ preventScroll: true });
      } else {
        seek();
        video.play().catch(() => { video.controls = true; });
      }
    });
  }
  function display(open) {
    sheet.hidden = !open;
    main.classList.toggle('reading', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('span').textContent = open ? '歌詞を閉じる' : '歌詞を読む';
    if (open) {
      manualUntil = 0;
      if (video.currentTime * fps < +lines[0].dataset.in) scroll.scrollTop = 0;
      update(true);
    }
    tick();
    toggle.focus({ preventScroll: true });
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => display(sheet.hidden));
  document.addEventListener('keydown', e => {
    if (!sheet.hidden && e.key === 'Escape') display(false);
  });
  window.addEventListener('pagehide', () => video.pause());
})();
