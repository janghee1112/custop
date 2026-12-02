import { assets } from './site.config.js';

/** site.config.js 에 실제 캡처가 지정되면 임시 목업을 이미지로 바꾼다. */
export function initSlots() {
  document.querySelectorAll('[data-slot]').forEach((figure) => {
    const asset = assets[figure.dataset.slot];
    if (!asset?.src) return;

    const img = new Image();
    img.src = asset.src;
    img.alt = asset.alt ?? '';
    img.loading = 'lazy';
    img.decoding = 'async';
    if (asset.width) img.width = asset.width;
    if (asset.height) img.height = asset.height;

    // 이미지가 실제로 열렸을 때만 교체한다. 실패하면 목업이 그대로 남는다.
    img.addEventListener('load', () => {
      figure.querySelector('.app-window')?.replaceWith(img);
      figure.querySelector('figcaption')?.remove();
    }, { once: true });
  });
}

/** 세션 타임라인: 섹션에 처음 들어올 때 한 번 시간 순서대로 채운다. */
export function initTimelineReveal(reducedMotion) {
  const timeline = document.querySelector('[data-timeline]');
  if (!timeline || reducedMotion || !('IntersectionObserver' in window)) return;

  timeline.classList.add('will-reveal');
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    timeline.classList.add('is-in');
    observer.disconnect();
  }, { threshold: 0.6 });
  observer.observe(timeline);
}
