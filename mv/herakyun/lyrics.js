(() => {
  // Times are [first, past last) frames of the approved 24 fps subtitles.
  // The film and portfolio MP3 share these replies. The original Suno take omits them.
  const cues = [
    [8, 43, "g", "ねえ、見てる？"],
    [48, 92, "m", "えっ、あ、見てます"],
    [428, 492, "v", "右目にラメ　左にハート"],
    [492, 559, "v", "どっちが好きって　送って三時間"],
    [559, 621, "v", "推しの自撮りに　秒でハート"],
    [621, 685, "v", "あたしのハートは　既読のまんま"],
    [689, 743, "v", "ピンクのピンを　バッテンに"],
    [743, 762, "g", "もういい"],
    [762, 817, "v", "打って　消して　また打って"],
    [818, 867, "g", "ねえ　ねえ　ねえ"],
    [869, 951, "g", "いま　誰のこと見てんの？"],
    [952, 1017, "v", "地下の階段　駆け上がって"],
    [1017, 1083, "v", "夜風にツインテ　ひっぱられて"],
    [1083, 1111, "v", "泣くまで　あと"],
    [1111, 1146, "g", "さん　に　いち"],
    [1146, 1206, "h", "その前に！"],
    [1211, 1245, "h", "ヘラって踊れ"],
    [1245, 1279, "h", "ヘラって踊れ"],
    [1279, 1344, "v", "黒いリボンが　ほどけるまで"],
    [1344, 1409, "v", "目ぇ　そらしたら　もう一回"],
    [1409, 1471, "h", "ドキドキ　病みドキ"],
    [1472, 1538, "v", "今夜だけは　あたしを推して"],
    [1540, 1572, "g", "あたしを　あたしを"],
    [1573, 1605, "g", "ねえ　ちゃんと見て"],
    [1605, 1628, "m", "ずっと"],
    [1864, 1925, "v", "終電まぎわ　改札前"],
    [1925, 1991, "v", "息切らしてる　きみを発見"],
    [1992, 2054, "v", "ごめんの前に　なんで　なんで"],
    [2054, 2120, "v", "あたしの振りで　手が動く？"],
    [2127, 2189, "v", "片耳借りた　イヤホンで"],
    [2190, 2252, "v", "聴こえた声が　あたしで"],
    [2256, 2316, "g", "ちょ　ちょ　ちょっと"],
    [2322, 2383, "g", "どこまで見てんの？"],
    [2386, 2419, "h", "ヘラって踊れ"],
    [2419, 2453, "h", "ヘラって踊れ"],
    [2453, 2517, "v", "きみが笑うと　調子くるう"],
    [2517, 2544, "h", "右　左"],
    [2544, 2582, "h", "あっ　間違えた"],
    [2582, 2640, "h", "ドキドキ　病みドキ"],
    [2640, 2717, "g", "ねえ　そこまで　マネしないで"],
    [2719, 2753, "m", "あのっ、二番のサビ"],
    [2753, 2783, "m", "半拍フライングして"],
    [2783, 2815, "m", "てへっ、てなるとこ"],
    [2815, 2854, "m", "あれ、もう無限リピで！"],
    [2855, 2872, "m", "えっと……"],
    [2872, 2937, "m", "僕の推し、　きみ、なんだけど。"],
    [2940, 2957, "g", "……は？"],
    [2957, 2989, "g", "もっかい言ってよ"],
    [3000, 3026, "m", "好きです。"],
    [3031, 3077, "m", "きみが、好きです。"],
    [3249, 3316, "v", "一万回の"],
    [3316, 3380, "v", "かわいいより"],
    [3381, 3446, "v", "きみの一回が"],
    [3446, 3517, "v", "ほしかった"],
    [3542, 3574, "h", "ヘラって踊れ"],
    [3574, 3608, "h", "ヘラって踊れ"],
    [3608, 3641, "v", "地雷でもいい"],
    [3641, 3673, "v", "オタクでもいい"],
    [3673, 3738, "v", "ふたり　おんなじとこで"],
    [3738, 3804, "h", "間違えて"],
    [3804, 3868, "h", "ドキドキ　病みドキ"],
    [3868, 3934, "v", "今夜からは　あたしが推すよ"],
    [3934, 3965, "g", "きみを　きみを"],
    [3965, 4007, "h", "きみだけを"],
    [4260, 4301, "g", "ねえ、明日も会える？"],
    [4308, 4327, "m", "はいっ！"],
    [4332, 4368, "g", "じゃあ、踊ろっか"],
  ];
  const main = document.querySelector('main');
  const film = document.getElementById('mv');
  const sheet = document.getElementById('lyrics');
  const lines = document.getElementById('lines');
  const show = document.querySelector('.words');
  const close = document.querySelector('.dismiss');
  const start = document.querySelector('.start');
  const fps = 24;
  let active = -1;
  let manualUntil = 0;
  let tick = 0;

  function follow(force = false) {
    if (sheet.hidden) return;
    const frame = Math.floor(film.currentTime * fps + .0001);
    const next = cues.findIndex(([from, to]) => frame >= from && frame < to);
    if (!force && active === next) return;
    lines.children[active]?.removeAttribute('aria-current');
    active = next;
    if (next < 0) return;
    const button = lines.children[next];
    button.setAttribute('aria-current', 'true');
    if (performance.now() >= manualUntil) {
      const y = button.getBoundingClientRect().top - lines.getBoundingClientRect().top;
      lines.scrollTop += y - (lines.clientHeight - button.offsetHeight) / 2;
    }
  }

  function watch() {
    cancelAnimationFrame(tick);
    if (sheet.hidden || film.paused || film.ended) return;
    follow();
    tick = requestAnimationFrame(watch);
  }

  function seek(from) {
    manualUntil = 0;
    // Starting through the shared player keeps its error recovery and native controls.
    if (!film.hasAttribute('src')) start.click();
    film.currentTime = (from + .02) / fps;
    follow(true);
    film.play().catch(() => {}); // native play remains available
  }

  for (const [i, [from, , type, text]] of cues.entries()) {
    const line = document.createElement('button');
    line.type = 'button';
    if (type === 'm' || type === 'g') {
      line.dataset.part = type === 'm' ? 'him' : 'her';
      line.textContent = (type === 'm' ? '彼' : '彼女') + '「' + text + '」';
    } else {
      line.textContent = text;
    }
    if (i && from - cues[i - 1][1] > fps) line.className = 'break';
    line.addEventListener('click', () => seek(from));
    lines.append(line);
  }

  function reading(open) {
    main.classList.toggle('reading', open);
    sheet.hidden = !open;
    show.setAttribute('aria-expanded', String(open));
    (open ? close : show).focus({ preventScroll: true });
    if (open) {
      manualUntil = 0;
      const upcoming = cues.findIndex(([, end]) => end > film.currentTime * fps);
      const row = lines.children[upcoming < 0 ? cues.length - 1 : upcoming];
      lines.scrollTop = row.offsetTop - lines.offsetTop - lines.clientHeight / 2;
      follow(true);
    }
    watch();
  }
  for (const name of ['pointerdown', 'wheel', 'keydown']) {
    lines.addEventListener(name, () => { manualUntil = performance.now() + 4500; }, { passive: true });
  }
  for (const name of ['timeupdate', 'pause', 'seeking', 'seeked', 'ended']) {
    film.addEventListener(name, () => follow());
  }
  film.addEventListener('play', watch);
  show.hidden = false;
  show.addEventListener('click', () => reading(true));
  close.addEventListener('click', () => reading(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !sheet.hidden) reading(false);
  });
})();
