import { download } from './site.config.js';

/** 헤더와 마지막 섹션의 다운로드 버튼이 같은 상태를 공유한다. */
export function initDownload() {
  const ready = typeof download.url === 'string' && /^https:\/\//.test(download.url);
  const state = document.querySelector('[data-download-state]');

  document.querySelectorAll('[data-download]').forEach((button) => {
    if (!ready) {
      button.disabled = true;
      button.textContent = download.label;
      return;
    }
    const link = document.createElement('a');
    link.className = button.className;
    if (button.hasAttribute('aria-describedby')) {
      link.setAttribute('aria-describedby', button.getAttribute('aria-describedby'));
    }
    link.href = download.url;
    link.textContent = download.label;
    button.replaceWith(link);
  });

  if (state) {
    state.textContent = ready ? download.readyText : download.pendingText;
    state.hidden = ready && !download.readyText;
  }
}
