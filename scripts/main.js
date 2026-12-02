import { assets } from './site.config.js';
import { initDownload } from './download.js';
import { initNav } from './nav.js';
import { initFaq } from './faq.js';
import { initSlots, initTimelineReveal } from './slots.js';
import { mountGameScene, mountGameVideo } from './game-scene.js';
import { initContextWindows } from './context-windows.js';
import { initPetDemo } from './pet-demo.js';
import { initScrollJourney } from './scroll-journey.js';

// 주소에 ?reduce-motion 을 붙이면 OS 설정을 바꾸지 않고도 모션 감소 경로를 점검할 수 있다 (QA용)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  || new URLSearchParams(location.search).has('reduce-motion');
if (reducedMotion) document.documentElement.classList.add('reduce-motion');

initDownload();
initNav();
initFaq();
initSlots();
initTimelineReveal(reducedMotion);

document.querySelectorAll('[data-game-canvas]').forEach((canvas) => {
  mountGameScene(canvas, { animate: !reducedMotion });
});
mountGameVideo(document.querySelector('[data-game-slot]'), assets.gameVideo);

// 창 선택, 펫 시연, 스크롤 전환은 서로 신호를 주고받는다:
// 전환이 게임 창을 앞세우고(windows.setOverride), 데스크톱이 자리 잡으면 펫이 시작한다(pet.setDeskReady).
const windows = initContextWindows(reducedMotion);
let journey = null;
const pet = initPetDemo(reducedMotion, { isPinned: () => journey?.isPinned() ?? false });
journey = initScrollJourney(reducedMotion, { windows, onDeskReady: pet.setDeskReady });

// 헤더: 스크롤이 시작되면 아래 구분선
const header = document.querySelector('[data-header]');
const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
syncHeader();
window.addEventListener('scroll', syncHeader, { passive: true });

// 앵커 이동. #context 와 #pet 은 고정 무대일 때 문서상의 자리를 가진 앵커 요소가 받는다 (scroll-journey.js).
const behavior = reducedMotion ? 'auto' : 'smooth';
const goTo = (hash) => {
  if (hash === '#top') { window.scrollTo({ top: 0, behavior }); return true; }
  const target = hash.length > 1 && document.querySelector(hash);
  if (!target) return false;
  target.scrollIntoView({ behavior, block: 'start' });
  return true;
};

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const hash = link.getAttribute('href');
  if (!goTo(hash)) return;
  event.preventDefault();
  history.pushState(null, '', hash === '#top' ? location.pathname : hash);
  if (link.classList.contains('skip-link')) {
    const main = document.querySelector('[data-context]');
    main?.setAttribute('tabindex', '-1');
    main?.focus({ preventScroll: true });
  }
});
