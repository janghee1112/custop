/**
 * 고정 무대의 스크롤 전환: Hero → 맥락 판단 → 펫 개입.
 *
 * 무대(.journey__stage) 하나가 화면에 붙어 있는 동안, 스크롤 위치에서 진행도 두 개를 구한다.
 *   a (0→1)  Hero → 맥락 판단        거리 --pin-a
 *            (그 사이 --pin-hold 만큼은 아무것도 움직이지 않는다. 창을 눌러 보는 자리)
 *   b (0→1)  맥락 판단 → 펫 개입     거리 --pin-b
 * 화면의 모든 값은 (a, b) 만으로 계산한다. 상태를 쌓지 않으므로 빠르게 넘기거나 되돌려도,
 * 앵커로 건너뛰어도 같은 스크롤 위치에서는 항상 같은 화면이 나온다.
 *
 * a 구간
 *   0.00 ~ 0.26  제목과 부제가 물러난다
 *   0.00 ~ 0.36  목표 입력창이 화면 가운데로 올라온다
 *   0.26 ~ 0.76  입력창 테두리가 커지며 화면 밖으로 나간다. 테두리 안쪽에는 다음 장면이
 *                같은 배율로 축소돼 들어 있어서, 입력창 안으로 들어가는 것이 곧 도착이다
 *   0.30 ~ 0.84  입력창의 목표 문장이 다음 장면의 "목표" 자리로 옮겨 간다
 *   0.62 ~ 0.90  왼쪽 설명이 자리를 잡는다
 *
 * b 구간: 창 두 개는 새로 그리지 않는다. 2번 섹션의 그 요소가 그대로 데스크톱 안의 자리로 간다
 *   0.00 ~ 0.30  왼쪽 설명이 스크롤과 같은 속도로 위로 빠진다
 *   0.06 ~ 0.94  창 두 개가 데스크톱 안의 자리로 이동하며 작아지고,
 *                데스크톱 배경이 창 둘레에서부터 제 크기까지 넓어진다 (둘은 같은 곡선을 쓴다)
 *   0.42         게임 창이 앞으로 나온다 (되돌릴 때는 0.34 에서 방문자가 고른 창으로 복귀)
 *   0.42 ~ 0.86  제목과 메뉴바가 나타난다
 *   1.00         자리 잡음. 펫 시연은 이때부터 (scripts/pet-demo.js)
 *
 * 고정 무대를 쓰지 않고 일반 배치로 남기는 경우: 모션 감소 설정, 두 장면이 한 화면에 다 안 들어가는 낮은 창.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const span = (p, from, to) => clamp01((p - from) / (to - from));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

const NAMES = ['game', 'study'];

export function initScrollJourney(reducedMotion, { windows, onDeskReady } = {}) {
  const journey = document.querySelector('[data-journey]');
  if (!journey) return { isPinned: () => false, contextTop: () => null, petTop: () => null };

  const $ = (selector) => journey.querySelector(selector);
  const stage = $('[data-stage]');
  const world = $('[data-world]');
  const heroCopy = $('[data-hero-copy]');
  const bar = $('[data-goalbar]');
  const ring = $('[data-ring]');
  const fly = $('[data-goal-fly]');
  const goalSrc = $('[data-goal-src]');
  const goalDst = $('[data-goal-dst]');
  const sceneInner = $('[data-context-inner]');
  const sceneCopy = $('[data-context-copy]');
  const winRoot = $('[data-windows]');
  const slots = Object.fromEntries(NAMES.map((n) => [n, $(`[data-win-slot="${n}"]`)]));
  const deskSlots = Object.fromEntries(NAMES.map((n) => [n, $(`[data-desk-slot="${n}"]`)]));
  const petInner = $('[data-pet-inner]');
  const petHead = $('[data-pet-head]');
  const deskWrap = $('[data-desktop-wrap]');
  const desk = $('[data-desktop]');
  const menubar = $('[data-desktop-menubar]');
  const petControls = $('[data-pet-controls]');
  const header = document.querySelector('[data-header]');

  // #context, #pet 의 주인: 고정 무대에서는 문서상의 자리를 가진 앵커, 정적 배치에서는 섹션 자신
  const targets = {
    context: { section: $('[data-context]'), anchor: $('[data-anchor="context"]') },
    pet: { section: $('[data-pet-scene]'), anchor: $('[data-anchor="pet"]') },
  };
  const assignIds = (toAnchors) => {
    for (const [id, { section, anchor }] of Object.entries(targets)) {
      (toAnchors ? section : anchor).removeAttribute('id');
      (toAnchors ? anchor : section).id = id;
    }
  };

  const animated = [heroCopy, bar, ring, fly, world, sceneCopy, slots.game, slots.study, desk, menubar, petHead, petControls];

  let pinned = false;
  let m = null; // 측정값
  let ticking = false;
  let last = '';
  let deskReady = false;
  let gameForward = false;

  const clearInline = () => {
    for (const el of animated) el.removeAttribute('style');
    winRoot.style.removeProperty('--flat');
  };

  const relRect = (el, origin) => {
    const r = el.getBoundingClientRect();
    return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
  };

  const setDeskReady = (next) => {
    if (next === deskReady) return;
    deskReady = next;
    onDeskReady?.(next);
  };

  function leavePinned() {
    journey.classList.remove('is-pinned', 'is-settled', 'is-past-hero', 'is-desk', 'is-desk-ready');
    winRoot.inert = false;
    assignIds(false);
    windows?.setOverride(null);
    gameForward = false;
    setDeskReady(false);
    pinned = false;
    m = null;
  }

  function measure() {
    clearInline();
    journey.classList.remove('is-settled', 'is-past-hero', 'is-desk', 'is-desk-ready');
    journey.classList.add('is-pinned');

    const vw = stage.clientWidth;
    const vh = stage.clientHeight;
    const headerH = header ? header.offsetHeight : 0;
    const room = vh - headerH;
    const fits = !reducedMotion && vh >= 520
      && sceneInner.offsetHeight <= room - 24
      && petInner.offsetHeight <= room - 28;

    if (!fits) { leavePinned(); return; }

    // 숨겨 둔 원본 글자의 자리를 재려면 잠깐 보여야 한다
    goalSrc.style.visibility = 'visible';
    goalDst.style.visibility = 'visible';
    const origin = stage.getBoundingClientRect();
    const barR = relRect(bar, origin);
    const src = relRect(goalSrc, origin);
    const dst = relRect(goalDst, origin);
    goalSrc.style.visibility = '';
    goalDst.style.visibility = '';

    // 창의 출발 자리(2번 섹션)와 도착 자리(데스크톱 안)
    const home = Object.fromEntries(NAMES.map((n) => [n, relRect(slots[n], origin)]));
    const target = Object.fromEntries(NAMES.map((n) => [n, relRect(deskSlots[n], origin)]));
    const wrap = relRect(deskWrap, origin);

    // 데스크톱 배경의 출발 모양: 창 두 개를 감싸는 사각형 (틀 기준 좌표)
    const x0 = Math.min(home.game.x, home.study.x);
    const y0 = Math.min(home.game.y, home.study.y);
    const x1 = Math.max(home.game.x + home.game.w, home.study.x + home.study.w);
    const y1 = Math.max(home.game.y + home.game.h, home.study.y + home.study.h);
    const hug = { x: x0 - wrap.x, y: y0 - wrap.y, w: x1 - x0, h: y1 - y0 };

    const css = getComputedStyle(journey);
    const ratio = (name) => parseFloat(css.getPropertyValue(name)) || 0;
    const barCy = barR.y + barR.h / 2;
    const grownW = barR.w * 1.1;
    m = {
      vw, vh, barR, barCy, src, dst, grownW, home, target, wrap, hug,
      // 장면의 시작 배율: 끝났을 때 테두리가 화면보다 충분히 커지도록 역산
      s0: Math.min(0.86, grownW / (vw * 1.3)),
      distA: ratio('--pin-a') * vh,
      hold: ratio('--pin-hold') * vh,
      distB: ratio('--pin-b') * vh,
    };
    assignIds(true);
    pinned = true;
    last = '';
  }

  /** a 구간: Hero → 맥락 판단 */
  function renderHero(a, settled) {
    if (settled) {
      world.style.cssText = '';
      return;
    }
    const { vw, vh, barR, barCy, src, dst, grownW, s0 } = m;

    // 제목: 뒤로 물러난다
    const recede = easeOut(span(a, 0, 0.26));
    heroCopy.style.opacity = String(1 - recede);
    heroCopy.style.transform = `translate3d(0, ${-30 * recede}px, 0) scale(${1 - 0.07 * recede})`;

    // 입력창: 가운데로
    const rise = easeInOut(span(a, 0, 0.36));
    const cx = vw / 2;
    const cy = lerp(barCy, vh / 2, rise);
    const dy = cy - barCy;

    // 확대: 장면 배율 s 와 테두리 크기가 같은 비율로 자란다 (지수 보간 = 일정한 줌 속도감)
    const zoomT = span(a, 0.26, 0.76);
    const zoom = easeInOut(zoomT);
    const s = Math.pow(s0, 1 - zoom);
    const w = lerp(barR.w, grownW, rise) * (s / s0);
    const aspect = lerp(barR.w / barR.h, vw / vh, easeOut(span(zoomT, 0, 0.8)));
    const h = w / aspect;
    const left = cx - w / 2;
    const top = cy - h / 2;
    const radius = lerp(16, 40, zoom);
    const outside = left < -2 && top < -2;

    ring.style.width = `${w}px`;
    ring.style.height = `${h}px`;
    ring.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    ring.style.borderRadius = `${radius}px`;
    ring.style.boxShadow = `0 18px 44px -18px rgba(38, 40, 35, ${0.22 * (1 - zoom)})`;
    ring.style.background = zoom > 0 ? `color-mix(in srgb, var(--bg) ${Math.round(span(zoomT, 0, 0.5) * 100)}%, var(--surface))` : '';

    // 입력창의 나머지 부품(라벨, 시간, 버튼)은 테두리와 함께 올라오다 사라진다
    bar.style.transform = `translate3d(0, ${dy}px, 0)`;
    bar.style.opacity = String(1 - span(a, 0.24, 0.36));

    // 다음 장면: 테두리 안쪽으로만 보이고, 테두리와 같은 배율로 커진다
    world.style.opacity = String(span(zoomT, 0.14, 0.42));
    world.style.transformOrigin = `${cx}px ${cy}px`;
    world.style.transform = `scale(${s})`;
    world.style.clipPath = outside
      ? 'none'
      : `inset(${top}px ${vw - left - w}px ${vh - top - h}px ${left}px round ${radius}px)`;

    // 목표 문장: 입력창 → 다음 장면의 "목표" 자리
    const travel = easeInOut(span(a, 0.3, 0.84));
    fly.style.transform = `translate3d(${lerp(src.x, dst.x, travel)}px, ${lerp(src.y + dy, dst.y, travel)}px, 0)`;

    // 왼쪽 설명
    const copyIn = easeOut(span(a, 0.62, 0.9));
    sceneCopy.style.opacity = String(copyIn);
    sceneCopy.style.transform = `translate3d(${-14 * (1 - copyIn)}px, 0, 0)`;
    sceneCopy.style.visibility = '';
  }

  /** b 구간: 맥락 판단 → 펫 개입 */
  function renderDesk(b, settled) {
    const { home, target, wrap, hug, distB } = m;
    const arrived = b >= 0.999;

    // 왼쪽 설명: 스크롤과 거의 같은 속도로 위로 빠진다 (a 구간이 끝난 뒤에만 관여)
    if (settled) {
      const gone = span(b, 0.02, 0.3);
      if (b <= 0) {
        sceneCopy.style.cssText = '';
      } else {
        sceneCopy.style.opacity = String(1 - gone);
        sceneCopy.style.transform = `translate3d(0, ${-0.9 * b * distB}px, 0)`;
        sceneCopy.style.visibility = gone >= 1 ? 'hidden' : '';
      }
    }

    // 창 두 개와 데스크톱 배경은 같은 곡선으로 움직여서 서로의 위치 관계가 흐트러지지 않는다
    const move = easeInOut(span(b, 0.06, 0.94));

    for (const name of NAMES) {
      const from = home[name];
      const to = target[name];
      slots[name].style.transform = move <= 0
        ? ''
        : `translate(${lerp(0, to.x - from.x, move)}px, ${lerp(0, to.y - from.y, move)}px) scale(${lerp(1, to.w / from.w, move)})`;
    }
    winRoot.style.setProperty('--flat', easeInOut(span(b, 0.2, 0.8)).toFixed(3));

    if (arrived) {
      desk.style.cssText = '';
      menubar.style.cssText = '';
      petHead.style.cssText = '';
      petControls.style.cssText = '';
      return;
    }

    desk.style.width = `${lerp(hug.w, wrap.w, move)}px`;
    desk.style.height = `${lerp(hug.h, wrap.h, move)}px`;
    desk.style.transform = `translate(${lerp(hug.x, 0, move)}px, ${lerp(hug.y, 0, move)}px)`;
    desk.style.opacity = String(span(b, 0.06, 0.34));
    desk.style.visibility = b <= 0.06 ? 'hidden' : '';
    menubar.style.opacity = String(span(b, 0.5, 0.86));

    const headIn = easeOut(span(b, 0.42, 0.86));
    petHead.style.opacity = String(headIn);
    petHead.style.transform = `translate3d(0, ${16 * (1 - headIn)}px, 0)`;
    petControls.style.opacity = String(span(b, 0.8, 1));
  }

  function render(a, b) {
    if (!pinned) return;
    const key = `${a}|${b}`;
    if (key === last) return;
    last = key;

    const settled = a >= 0.999;
    const inDesk = b > 0.3;
    journey.classList.toggle('is-settled', settled);
    journey.classList.toggle('is-past-hero', a > 0.5);
    journey.classList.toggle('is-desk', inDesk);
    journey.classList.toggle('is-desk-ready', b >= 0.999);
    winRoot.inert = inDesk;

    renderHero(a, settled);
    renderDesk(b, settled);

    // 게임 창을 앞으로. 경계에서 떨리지 않도록 올라갈 때와 내려올 때의 기준을 다르게 둔다
    gameForward = b > (gameForward ? 0.34 : 0.42);
    windows?.setOverride(gameForward ? 'game' : null);

    setDeskReady(b >= 0.999);
  }

  const progress = () => {
    const y = -journey.getBoundingClientRect().top;
    return [clamp01(y / m.distA), clamp01((y - m.distA - m.hold) / m.distB)];
  };

  const onScroll = () => {
    if (!pinned || ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (pinned) render(...progress());
    });
  };

  const setup = () => {
    measure();
    if (pinned) render(...progress());
    else clearInline();
  };

  setup();
  window.addEventListener('scroll', onScroll, { passive: true });

  let resizeTimer = 0;
  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  window.addEventListener('resize', () => {
    // 모바일 주소창이 접히며 생기는 작은 높이 변화에는 다시 재지 않는다
    const dw = Math.abs(window.innerWidth - lastW);
    const dh = Math.abs(window.innerHeight - lastH);
    if (dw === 0 && dh < 120) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      lastW = window.innerWidth;
      lastH = window.innerHeight;
      setup();
    }, 120);
  });
  document.fonts?.ready.then(setup);

  /** 각 장면이 자리 잡은 지점의 문서 좌표 (고정 무대일 때만) */
  const journeyTop = () => journey.getBoundingClientRect().top + window.scrollY;
  const contextTop = () => (pinned ? journeyTop() + m.distA : null);
  const petTop = () => (pinned ? journeyTop() + m.distA + m.hold + m.distB : null);

  // 키보드 포커스가 아직 도착하지 않은 장면으로 들어가면 그 장면으로 데려간다
  winRoot.addEventListener('focusin', () => {
    if (pinned && !journey.classList.contains('is-settled')) window.scrollTo({ top: contextTop(), behavior: 'auto' });
  });
  petControls.addEventListener('focusin', () => {
    if (pinned && !deskReady) window.scrollTo({ top: petTop(), behavior: 'auto' });
  });

  return { isPinned: () => pinned, contextTop, petTop };
}
