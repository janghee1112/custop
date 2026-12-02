/**
 * 화면 균열. 펫 그림과는 별개의 층(캔버스)에 그린다.
 *
 * 균열의 모양은 콤보 animation.json 의 타격 이벤트 세 개에서 한 번 만들어 둔다:
 *   자리    contact_point_px (그림 안의 접촉점)
 *   시각    time_ms (콤보 안에서의 시각)
 *   크기    suggested_relative_strength (1 → 1.3 → 1.8). 원은 작게, 투는 넓게, 발차기는 크게.
 * 난수에 고정된 씨앗을 쓰므로 볼 때마다, 어느 화면에서나 같은 모양이 나온다.
 *
 * 좌표는 펫 그림의 단위(512 기준)이고 원점은 발 기준점이다. 그리는 쪽이 캔버스를 펫과 같은
 * 배율로 맞춰 놓으므로 무대가 달라져도 균열은 펫의 앞발, 발바닥과 같은 자리에 같은 비율로 놓인다.
 *
 * 시간은 그리는 쪽이 넘겨주는 "콤보 안에서의 시각" 하나만 본다. 자체 타이머가 없다.
 */

const TAU = Math.PI * 2;
const FADE_MS = 1000;      // 펫이 돌아서기 시작할 때부터 이만큼에 걸쳐 사라진다
const LINE = '#262823';
const GLINT = '#FFFFFF';
const PEAK_OPACITY = 0.88;

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutQuart = (t) => 1 - (1 - t) ** 4;
const easeInOut = (t) => t * t * (3 - 2 * t);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 한 방향으로 조금씩 꺾이며 뻗는 금. d 는 충격점에서부터 잰 거리다. */
function walk(rand, x, y, heading, startD, length) {
  const points = [{ x, y, d: startD }];
  let d = startD;
  let angle = heading;
  const end = startD + length;
  while (d < end - 0.5) {
    const step = Math.min(end - d, lerp(8, 20, rand()) * (0.75 + (d - startD) / length));
    angle += (rand() - 0.5) * 0.5;
    angle += (heading - angle) * 0.3;   // 원래 방향으로 되돌아오려는 힘: 멀리서 보면 곧게 뻗는다
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
    d += step;
    points.push({ x, y, d });
  }
  return points;
}

function pointAt(points, d) {
  for (let i = 1; i < points.length; i += 1) {
    if (points[i].d >= d) {
      const a = points[i - 1];
      const b = points[i];
      const t = (d - a.d) / (b.d - a.d || 1);
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), d };
    }
  }
  return null;
}

function makeImpact(event, origin, seed) {
  const rand = mulberry32(seed);
  const strength = event.suggested_relative_strength;
  const cx = event.contact_point_px[0] - origin[0];
  const cy = event.contact_point_px[1] - origin[1];
  const reach = 62 * strength ** 3.2;              // 62 → 144 → 407
  const count = Math.round(2 + 5 * strength);      // 7 → 9 → 11
  const lines = [];
  const facets = [];

  // 충격점에서 사방으로 뻗는 금
  const turn = rand() * TAU;
  const rays = [];
  for (let i = 0; i < count; i += 1) {
    const heading = turn + ((i + (rand() - 0.5) * 0.6) / count) * TAU;
    const length = reach * (i % 3 === 0 ? lerp(0.92, 1.12, rand()) : lerp(0.48, 0.86, rand()));
    const r0 = lerp(3.5, 7, rand()) * strength ** 0.7;
    const points = walk(rand, cx + Math.cos(heading) * r0, cy + Math.sin(heading) * r0, heading, r0, length - r0);
    rays.push({ heading, length, points });
    lines.push(points);
  }

  // 충격점: 금이 시작되는 자리들을 이은 작은 조각
  const core = rays.map((ray) => ({ ...ray.points[0], d: 0 }));
  lines.push([...core, core[0]]);

  // 곁가지
  const forkChance = 0.07 + 0.07 * strength;
  rays.forEach((ray) => {
    ray.points.forEach((node, i) => {
      const along = node.d / ray.length;
      if (i === 0 || along < 0.22 || along > 0.82 || rand() > forkChance) return;
      const side = rand() < 0.5 ? -1 : 1;
      const heading = ray.heading + side * lerp(0.4, 0.95, rand());
      lines.push(walk(rand, node.x, node.y, heading, node.d, (ray.length - node.d) * lerp(0.35, 0.65, rand())));
    });
  });

  // 이웃한 금을 잇는 가로 금. 셀수록 여러 겹이 생긴다
  const rings = strength < 1.2 ? [[0.45, 0.45]]
    : strength < 1.6 ? [[0.28, 0.6], [0.6, 0.4]]
      : [[0.13, 0.95], [0.29, 0.8], [0.5, 0.55], [0.76, 0.3]];
  const crossings = rings.map(([fraction, chance]) => rays.map((ray, i) => {
    const next = rays[(i + 1) % count];
    if (rand() > chance) return null;
    const a = pointAt(ray.points, reach * fraction * lerp(0.9, 1.1, rand()));
    const b = pointAt(next.points, reach * fraction * lerp(0.9, 1.1, rand()));
    if (!a || !b) return null;
    const d = Math.max(a.d, b.d);
    lines.push([{ ...a, d }, { ...b, d }]);
    return [a, b];
  }));

  // 두 겹의 가로 금 사이에 낀 유리 조각 몇 개는 빛을 다르게 받는다
  for (let ring = 0; ring + 1 < crossings.length; ring += 1) {
    crossings[ring].forEach((inner, i) => {
      const outer = crossings[ring + 1][i];
      if (!inner || !outer || rand() > 0.6) return;
      facets.push({ points: [inner[0], outer[0], outer[1], inner[1]], d: outer[0].d, alpha: lerp(0.07, 0.16, rand()) });
    });
  }

  return {
    time: event.time_ms,
    grow: 120 + 45 * strength,          // 금이 끝까지 뻗는 데 걸리는 시간
    reach: reach * 1.15,                // 가장 긴 금의 끝
    width: 1.5 + 1.1 * strength,        // 충격점 근처의 굵기 (그림 단위)
    lines,
    facets,
  };
}

export function buildCracks(combo) {
  const seeds = [7, 31, 113];
  return {
    impacts: combo.events
      .filter((event) => event.type === 'contact')
      .map((event, i) => makeImpact(event, combo.origin_px, seeds[i % seeds.length] + i)),
    fadeStart: combo.total_duration_ms,   // 콤보가 끝나고 펫이 돌아서는 순간
  };
}

/** 균열 층 전체의 불투명도. 0 이면 그릴 것이 없다. */
export function crackOpacity(cracks, local) {
  if (local < cracks.impacts[0].time) return 0;
  return PEAK_OPACITY * (1 - easeInOut(clamp01((local - cracks.fadeStart) / FADE_MS)));
}

function strokeLines(ctx, impact, front, color, scale, dx, dy, boost) {
  ctx.strokeStyle = color;
  const thinnest = 0.75 / scale;
  impact.lines.forEach((points) => {
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1];
      const b = points[i];
      if (a.d >= front && b.d >= front) break;
      // 금의 앞쪽 끝이 이 마디 안에 있으면 거기까지만 긋는다
      const t = b.d <= front || b.d === a.d ? 1 : (front - a.d) / (b.d - a.d);
      const taper = 1 - 0.72 * clamp01(((a.d + b.d) / 2) / impact.reach) ** 0.7;
      ctx.lineWidth = Math.max(thinnest, impact.width * taper * boost);
      ctx.beginPath();
      ctx.moveTo(a.x + dx, a.y + dy);
      ctx.lineTo(lerp(a.x, b.x, t) + dx, lerp(a.y, b.y, t) + dy);
      ctx.stroke();
    }
  });
}

/**
 * ctx 는 원점이 펫의 발 기준점, 배율이 펫과 같도록 맞춰져 있어야 한다.
 * scale 은 그 배율(그림 단위 1 이 몇 CSS px 인지)이고, 선이 너무 가늘어지지 않게 하는 데만 쓴다.
 */
export function drawCracks(ctx, cracks, local, scale) {
  const live = cracks.impacts
    .filter((impact) => local >= impact.time)
    .map((impact) => {
      const age = local - impact.time;
      return {
        impact,
        front: impact.reach * easeOutQuart(clamp01(age / impact.grow)),
        fresh: 1 - clamp01(age / 170),   // 막 생긴 금은 잠깐 더 굵고 밝다
      };
    });
  const glint = 0.9 / scale;
  ctx.lineCap = 'round';

  live.forEach(({ impact, front }) => {
    impact.facets.forEach((facet) => {
      if (facet.d > front) return;
      ctx.fillStyle = `rgba(255, 255, 255, ${facet.alpha})`;
      ctx.beginPath();
      facet.points.forEach((point, i) => (i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
      ctx.closePath();
      ctx.fill();
    });
  });
  // 밝은 선을 먼저, 어두운 선을 그 위에 살짝 어긋나게: 밝은 화면에서도 어두운 화면에서도 금이 보인다
  live.forEach(({ impact, front, fresh }) => strokeLines(ctx, impact, front, GLINT, scale, glint, glint, 1 + 1.4 * fresh));
  live.forEach(({ impact, front, fresh }) => strokeLines(ctx, impact, front, LINE, scale, 0, 0, 1 + 0.35 * fresh));
}
