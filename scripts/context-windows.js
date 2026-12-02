/**
 * 2번 섹션: 겹친 브라우저 창 두 개.
 * 창 자체가 버튼이다. 누르면 앞으로 나오고, 왼쪽의 판단 결과가 바뀐다.
 * 판단 결과는 실제 분석이 아니라 창마다 미리 정해 둔 예시 값이다.
 *
 * 두 가지를 따로 기억한다.
 *   choice   방문자가 고른 창. 판단 표시와 aria-pressed 가 따른다. 스크롤해도 유지된다.
 *   override 3번 장면으로 넘어가는 동안 scroll-journey.js 가 잠시 앞세우는 창(게임).
 *            풀리면 방문자가 고른 창으로 돌아온다.
 */

const VERDICTS = {
  study: { screen: 'SQL JOIN 정리 문서', state: 'related', label: '목표 관련' },
  game: { screen: 'YouTube 게임 영상', state: 'off', label: '목표와 무관' },
};

const LIFT_MS = 190;

export function initContextWindows(reducedMotion) {
  const root = document.querySelector('[data-windows]');
  if (!root) return { setOverride() {} };

  const slots = [...root.querySelectorAll('[data-win-slot]')];
  const wins = [...root.querySelectorAll('[data-win]')];
  const screen = document.querySelector('[data-verdict-screen]');
  const state = document.querySelector('[data-verdict-state]');

  let choice = root.dataset.front || 'study';
  let override = null;
  let shown = choice;
  let timer = 0;

  const paint = (name) => {
    shown = name;
    root.dataset.front = name;
    slots.forEach((slot) => slot.classList.toggle('is-front', slot.dataset.winSlot === name));
    wins.forEach((win) => win.classList.remove('is-lifting'));
  };

  /** 화면에서 앞에 놓을 창을 바꾼다: 겹친 창 밖으로 잠깐 비켜난 뒤 앞 순서로 들어온다 */
  const show = (name) => {
    clearTimeout(timer);
    timer = 0;
    if (name === shown) {
      wins.forEach((win) => win.classList.remove('is-lifting'));
      return;
    }
    if (reducedMotion) { paint(name); return; }
    wins.forEach((win) => win.classList.toggle('is-lifting', win.dataset.win === name));
    timer = setTimeout(() => { timer = 0; paint(name); }, LIFT_MS);
  };

  const choose = (name) => {
    if (override || name === choice) return;
    choice = name;
    wins.forEach((win) => win.setAttribute('aria-pressed', String(win.dataset.win === name)));

    const verdict = VERDICTS[name];
    screen.textContent = verdict.screen;
    state.textContent = verdict.label;
    state.dataset.state = verdict.state;
    state.classList.remove('is-changing');
    void state.offsetWidth;
    state.classList.add('is-changing');

    show(name);
  };

  wins.forEach((win) => win.addEventListener('click', () => choose(win.dataset.win)));

  return {
    setOverride(name) {
      if (name === override) return;
      override = name;
      show(override ?? choice);
    },
  };
}
