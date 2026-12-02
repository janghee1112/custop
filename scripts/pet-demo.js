/**
 * 3번 장면: 펫 개입 시연.
 * 그림과 균열은 pet-player.js 가 하나의 시간축으로 재생하고, 여기서는 재생 계기만 정한다.
 *
 *   고정 무대   데스크톱이 완전히 자리 잡았다는 신호(setDeskReady)를 받은 뒤 한 번.
 *               창이 다시 움직이기 시작하면 바로 멈추고 무대를 비운다. 끝까지 보지 못했다면 다음 도착 때 다시 재생한다.
 *   정적 배치   화면에 들어오면 한 번.
 *   모션 감소   재생하지 않는다. 마크업에 있는 정지 그림이 도착 자리에 서 있고 "다시 보기" 는 숨긴다.
 *   그림을 불러오지 못하면 모션 감소와 같은 정지 화면으로 남는다.
 *
 * 점검용: 주소에 ?pet-t=kick 처럼 붙이면 그 시각에 멈춘 화면을 보여준다.
 *   값은 숫자(ms), 이벤트 이름(arrival, punch_one, punch_two, kick, exit_start), 또는 이름에 시간을 더한 것.
 *   예: /?pet-t=kick#pet  /?pet-t=kick+250#pet  /?pet-t=3100#pet
 */
import { createPetPlayer } from './pet-player.js';

const LEAD_MS = 150; // 게임 창이 앞으로 나오는 전환이 끝나기를 잠깐 기다린다

export function initPetDemo(reducedMotion, { isPinned = () => false } = {}) {
  const stage = document.querySelector('[data-pet-stage]');
  const view = document.querySelector('[data-desktop-wrap]');
  const replay = document.querySelector('[data-pet-replay]');
  const petCanvas = stage?.querySelector('[data-pet-canvas]');
  const crackCanvas = stage?.querySelector('[data-crack-canvas]');
  const idle = { setDeskReady() {} };
  if (!stage || !view || !petCanvas || !crackCanvas) return idle;

  if (reducedMotion) {
    if (replay) replay.hidden = true;
    return idle;
  }

  const frozenAt = new URLSearchParams(location.search).get('pet-t');
  let loaded = false;
  let ready = false;      // 고정 무대에서 데스크톱이 자리 잡았는가
  let wanted = false;     // 그림을 불러오는 중에 재생 요청이 들어왔는가
  let finished = false;

  const player = createPetPlayer({ stage, petCanvas, crackCanvas, onEnd: () => { finished = true; } });
  stage.classList.add('is-live'); // 정지 그림을 치우고 캔버스가 무대를 맡는다

  const start = () => {
    if (!loaded) { wanted = true; return; }
    if (frozenAt !== null) player.seek(frozenAt);
    else player.play(LEAD_MS);
  };

  const begin = () => player.load().then(() => {
    loaded = true;
    if (wanted || (frozenAt !== null && !isPinned())) start();
  }).catch((error) => {
    console.warn(error);
    stage.classList.remove('is-live');
    if (replay) replay.hidden = true;
  });
  // 첫 화면의 로딩과 겹치지 않게 페이지가 다 뜬 뒤에 그림을 받는다 (56장, 약 1.7MB)
  if (document.readyState === 'complete') begin();
  else window.addEventListener('load', begin, { once: true });

  replay?.addEventListener('click', () => {
    if (isPinned() && !ready) return;
    start();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      if (isPinned() || finished || frozenAt !== null) return;
      if (entries.some((entry) => entry.isIntersecting) && !player.isPlaying()) start();
    }, { threshold: 0.65 }).observe(view);
  }

  return {
    setDeskReady(next) {
      ready = next;
      if (!next) { wanted = false; player.stop(); return; }
      if (!finished || frozenAt !== null) start();
    },
  };
}
