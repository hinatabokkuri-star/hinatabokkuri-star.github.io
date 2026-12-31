// Cross-origin MP4s use Content-Disposition: attachment on the download objects.
// Playback URLs stay inline. Keys are the audio file stems in songs.js.
(() => {
  const base = 'https://pub-f2b81be41b2b4aedb2d7072a28737c03.r2.dev/downloads/mv/';
  const files = {
    'saigo_no_10en': [
      { file: 'saigo-no-10en-a80a14b03f6d.mp4', bytes: 94513361, name: '最後の10円_MV.mp4' },
    ],
    'herakyun': [
      { file: 'herakyun-723bcf1dd0de.mp4', bytes: 146597610, name: 'ヘラきゅん！_MV｜11.ai.mp4' },
    ],
    'yoteigai-no-ao': [
      { file: 'yoteigai-no-ao-ef60146fbac6.mp4', bytes: 97950351, name: '予定外の青_MV.mp4' },
    ],
    'houkago-no-kinchiten': [
      { file: 'houkago-no-kinchiten-6fbf77b2f2a1.mp4', bytes: 145927373, name: '放課後の近地点_MV.mp4' },
    ],
    'hyakki-kage': [
      { format: 'wide', file: 'hyakki-kage-wide-b6a8874b767a.mp4', bytes: 83589998, name: '百鬼夜行絵巻 〜あしたも、影かして〜_MV_横版.mp4' },
      { format: 'vertical', file: 'hyakki-kage-vertical-63307d4477b7.mp4', bytes: 83552797, name: '百鬼夜行絵巻 〜あしたも、影かして〜_MV_縦版.mp4' },
    ],
    'kyoto-north-night': [
      { file: 'kyoto-north-night-85fc6f4efbe4.mp4', bytes: 97860322, name: '京都の夜は、北ほど深い_MV.mp4' },
    ],
    'like-kawatte-ageru': [
      { file: 'like-kawatte-ageru-398932e00f25.mp4', bytes: 173973185, name: 'Like －じゃあ、かわってあげる－_MV.mp4' },
    ],
  };
  const variants = { wide: '横版', vertical: '縦版' };

  class MVDownload extends HTMLElement {
    static get observedAttributes() { return ['track', 'format']; }

    connectedCallback() { this.render(); }

    attributeChangedCallback(name, before, after) {
      if (this.isConnected && before !== after) this.render();
    }

    render() {
      const track = this.getAttribute('track');
      const format = this.getAttribute('format');
      const entries = Object.prototype.hasOwnProperty.call(files, track) ? files[track] : [];
      this.replaceChildren();
      for (const item of entries) {
        if (format && item.format !== format) continue;
        const link = document.createElement('a');
        link.href = base + item.file;
        link.download = item.name;
        link.type = 'video/mp4';
        link.className = 'mv-download-link';
        const mb = Math.round(item.bytes / 1e6) + ' MB';
        const label = variants[item.format];
        const caption = label ? (format ? label + 'をダウンロード' : label + 'DL') : 'MVをダウンロード';
        link.title = item.name + '（' + mb + '）';
        link.setAttribute('aria-label', item.name.replace(/\.mp4$/, '').replaceAll('_', ' ') +
          ' をダウンロード（MP4・' + mb + '）');

        const text = document.createElement('span');
        text.className = 'mv-download-label';
        text.textContent = caption;
        const size = document.createElement('small');
        size.textContent = (entries.length > 1 && !format ? '' : 'MP4 · ') + mb;
        link.append(text, size);
        this.append(link);
      }
    }
  }

  customElements.define('mv-download', MVDownload);
})();
