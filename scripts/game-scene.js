/**
 * 게임 영상 자리에 쓰는 자체 제작 모션 (권리 문제가 없는 fallback).
 * 320×180 캔버스에 달리기 게임 장면을 그린다. 화면 밖에서는 멈춘다.
 */

const W = 320;
const H = 180;
const GROUND = 138;

function draw(ctx, t) {
  // 하늘
  ctx.fillStyle = '#232A3B';
  ctx.fillRect(0, 0, W, H);

  // 별
  ctx.fillStyle = '#5B6684';
  for (let i = 0; i < 24; i += 1) {
    const x = (i * 53 - t * 6) % W;
    ctx.fillRect((x + W) % W, (i * 37) % 90 + 6, 2, 2);
  }

  // 먼 언덕
  ctx.fillStyle = '#313B54';
  for (let i = 0; i < 5; i += 1) {
    const x = ((i * 110 - t * 18) % (W + 110) + W + 110) % (W + 110) - 110;
    ctx.beginPath();
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x + 55, GROUND - 46 - (i % 2) * 14);
    ctx.lineTo(x + 110, GROUND);
    ctx.fill();
  }

  // 땅
  ctx.fillStyle = '#3F8F6B';
  ctx.fillRect(0, GROUND, W, 6);
  ctx.fillStyle = '#2C5F49';
  ctx.fillRect(0, GROUND + 6, W, H - GROUND - 6);
  ctx.fillStyle = '#25503D';
  for (let i = 0; i < 12; i += 1) {
    const x = ((i * 32 - t * 90) % (W + 32) + W + 32) % (W + 32) - 32;
    ctx.fillRect(x, GROUND + 14, 14, 4);
  }

  // 장애물과 동전 (1.6초마다 하나)
  const period = 1.6;
  const phase = (t % period) / period;
  const obstacleX = W + 20 - phase * (W + 60);
  ctx.fillStyle = '#E0704A';
  ctx.fillRect(obstacleX, GROUND - 20, 16, 20);
  ctx.fillStyle = '#F1C453';
  ctx.fillRect(obstacleX + 3, GROUND - 58, 9, 9);

  // 주인공: 장애물이 다가오면 뛴다
  const playerX = 70;
  const distance = obstacleX - playerX;
  let jump = 0;
  if (distance < 62 && distance > -34) {
    const k = (62 - distance) / 96;
    jump = Math.sin(k * Math.PI) * 42;
  }
  const bob = jump ? 0 : Math.round(Math.abs(Math.sin(t * 14)) * 2);
  const y = GROUND - 22 - jump - bob;
  ctx.fillStyle = '#F4F1EA';
  ctx.fillRect(playerX, y, 18, 22);
  ctx.fillStyle = '#232A3B';
  ctx.fillRect(playerX + 11, y + 6, 4, 4);
  ctx.fillStyle = '#E0704A';
  ctx.fillRect(playerX - 6, y + 4, 6, 5);

  // HUD
  ctx.fillStyle = '#F4F1EA';
  ctx.font = 'bold 10px ui-monospace, Menlo, monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(`SCORE ${String(Math.floor(t * 37) % 100000).padStart(5, '0')}`, 10, 10);
  ctx.fillStyle = '#E0704A';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(W - 20 - i * 12, 11, 8, 8);
}

export function mountGameScene(canvas, { animate = true } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let raf = 0;
  let visible = false;
  let start = 0;

  draw(ctx, 2.35); // 정지 화면 (모션 감소, 화면 밖)
  if (!animate) return;

  const frame = (now) => {
    if (!start) start = now;
    draw(ctx, (now - start) / 1000 + 2.35);
    raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  };
  const sync = () => {
    if (visible && !document.hidden && !raf) raf = requestAnimationFrame(frame);
  };

  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
}

/** 권리가 확인된 영상이 설정돼 있으면 캔버스 위에 얹고, 실패하면 캔버스로 돌아간다. */
export function mountGameVideo(slot, video) {
  if (!slot || !video?.src) return;
  const el = document.createElement('video');
  el.muted = true;
  el.loop = true;
  el.playsInline = true;
  el.autoplay = true;
  el.preload = 'metadata';
  if (video.poster) el.poster = video.poster;
  el.src = video.src;
  el.style.position = 'absolute';
  el.style.inset = '0';
  el.addEventListener('error', () => el.remove(), { once: true });
  slot.prepend(el);
}
