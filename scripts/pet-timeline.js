/**
 * 펫 시연의 시간표: 어느 시각에 어느 그림을 어디에 찍는지.
 *
 * 입력은 에셋에 딸려 온 구간별 animation.json 세 개(등장, 콤보, 퇴장)이고,
 * 에셋의 미리보기(preview.html)와 같은 규칙으로 무대 크기에 맞는 시간표를 만든다.
 * DOM 을 쓰지 않는 순수 계산이라 Node 에서도 돌린다 (tools/check-pet-timeline.mjs 가
 * 1024x800 기준 timeline.json 과 한 장씩 대조한다).
 *
 * 규칙
 *   - 그림마다 발 기준점(foot_anchor_px)이 있고, 그 점이 무대 위의 root 에 놓인다.
 *     root 는 그림과 함께 바뀐다. 한 그림이 보이는 동안 root 를 따로 보간하지 않는다
 *     (디딘 발이 미끄러지지 않게 하려는 에셋의 지시: root_sampling).
 *   - 배율은 .95 * min(무대 폭 / 1024, 무대 높이 / 800). 모든 구간이 같은 배율을 쓴다.
 *   - 무대가 넓을수록 걷기 반복이 늘어난다. 그래서 타격 시각은 무대 크기에 따라 달라지고,
 *     항상 "도착 시각 + 콤보 안에서의 시각"으로 구한다. 시각을 통째로 늘이거나 줄이지 않는다.
 */

/** display_scale_formula: ".95 * min(viewportWidth/1024, viewportHeight/800)" */
const REFERENCE = { width: 1024, height: 800, scale: 0.95 };

export const PET_CLIPS = ['shared_entry', 'combo', 'shared_exit'];

/** JSON 은 원본 PNG 이름을 가리킨다. 사이트에는 같은 이름의 WebP 를 둔다 (tools/import-pet.py). */
export const frameUrl = (base, clip, frame) => (
  frame.alpha_bbox ? `${base}/${clip}/${frame.file.replace(/\.png$/, '.webp')}` : null
);

export function buildPetSchedule(clips, width, height) {
  const { shared_entry: entry, combo, shared_exit: exit } = clips;
  const scale = REFERENCE.scale * Math.min(width / REFERENCE.width, height / REFERENCE.height);

  const [u, v] = entry.relative_layout.arrival_foot_uv;
  const arrival = { x: u * width, y: v * height };
  const steps = [];
  const put = (clip, index, start, duration, x) => {
    steps.push({ clip, index, start, end: start + duration, x, y: arrival.y });
  };

  // 1. 등장: 오른쪽 밖에서 걸어와(반복) 감속하고 정면으로 돈다
  const walkIn = entry.frames.slice(entry.walk_loop.first_frame - 1, entry.walk_loop.last_frame);
  const stop = entry.frames.slice(entry.stop_turn.first_frame - 1, entry.stop_turn.last_frame);
  const stride = entry.walk_loop.stride_px;
  const cycleIn = entry.walk_loop.duration_ms;
  const stopTravel = entry.stop_turn.travel_px;
  const anchorX = entry.foot_anchor_px[0];
  const outside = entry.relative_layout.fully_outside_margin_design_px;
  // 첫 그림의 왼쪽 끝이 무대 오른쪽 가장자리보다 바깥에서 시작하도록 반복 횟수를 정한다
  const repeatIn = Math.max(1, Math.ceil(
    ((width * (1 - u)) / scale + (anchorX - walkIn[0].alpha_bbox[0]) + outside - stopTravel) / stride,
  ));
  const startX = arrival.x + (repeatIn * stride + stopTravel) * scale;
  for (let cycle = 0; cycle < repeatIn; cycle += 1) {
    walkIn.forEach((frame, i) => {
      put('shared_entry', entry.walk_loop.first_frame - 1 + i, cycle * cycleIn + frame.start_ms, frame.duration_ms,
        startX + (-cycle * stride + frame.root_offset_px[0]) * scale);
    });
  }
  const stopStart = repeatIn * cycleIn;
  stop.forEach((frame, i) => {
    put('shared_entry', entry.stop_turn.first_frame - 1 + i, stopStart + frame.segment_start_ms, frame.duration_ms,
      arrival.x + frame.root_remaining_px[0] * scale);
  });
  const arrivalMs = stopStart + entry.stop_turn.duration_ms;

  // 2. 콤보: 제자리에서 원 → 투 → 발차기 → 회복
  combo.frames.forEach((frame, i) => put('combo', i, arrivalMs + frame.start_ms, frame.duration_ms, arrival.x));
  const exitMs = arrivalMs + combo.total_duration_ms;

  // 3. 퇴장: 오른쪽으로 돌아서 걸어 나간다(반복)
  const firstWalkOut = exit.walk_loop.first_frame - 1;
  const turn = exit.frames.slice(0, firstWalkOut);
  const walkOut = exit.frames.slice(firstWalkOut, exit.walk_loop.last_frame);
  const strideOut = exit.walk_loop.stride_px;
  const cycleOut = exit.walk_loop.duration_ms;
  const afterTurn = exit.walk_loop.root_start_after_turn_px;
  const lastOffset = walkOut[walkOut.length - 1].root_offset_px[0];
  // 마지막 걸음의 그림까지 무대 밖으로 완전히 나가도록 반복 횟수를 정한다 (exit.layout.repeat_formula)
  const repeatOut = Math.max(1, Math.ceil(
    ((width * (1 - u)) / scale + (exit.foot_anchor_px[0] - exit.layout.safe_alpha_left_px)
      + exit.layout.fully_offscreen_margin_px + (strideOut - lastOffset) - afterTurn) / strideOut,
  ));
  turn.forEach((frame) => {
    put('shared_exit', frame.frame - 1, exitMs + frame.start_ms, frame.duration_ms,
      arrival.x + frame.root_offset_px[0] * scale);
  });
  const walkOutMs = exitMs + exit.turn.duration_ms;
  for (let cycle = 0; cycle < repeatOut; cycle += 1) {
    walkOut.forEach((frame, i) => {
      put('shared_exit', firstWalkOut + i, walkOutMs + cycle * cycleOut + frame.segment_start_ms, frame.duration_ms,
        arrival.x + (afterTurn + cycle * strideOut + frame.root_offset_px[0]) * scale);
    });
  }
  const offscreenMs = walkOutMs + repeatOut * cycleOut;

  // 타격: 콤보 그림 안의 접촉점을 무대 좌표로 옮긴다
  const [originX, originY] = combo.origin_px;
  const hits = combo.events.filter((event) => event.type === 'contact').map((event) => ({
    id: event.id,
    time: arrivalMs + event.time_ms,
    hold: event.hold_ms,
    strength: event.suggested_relative_strength,
    x: arrival.x + (event.contact_point_px[0] - originX) * scale,
    y: arrival.y + (event.contact_point_px[1] - originY) * scale,
  }));

  return {
    width, height, scale, arrival, steps, hits,
    repeatIn, repeatOut,
    events: {
      arrival: arrivalMs,
      ...Object.fromEntries(hits.map((hit) => [hit.id, hit.time])),
      exit_start: exitMs,
      fully_offscreen: offscreenMs,
    },
    duration: offscreenMs,
  };
}

/** 시각 t 에 보이는 그림. 시작 전과 퇴장 뒤에는 null (무대에 아무도 없다). */
export function stepAt(schedule, t) {
  if (t < 0 || t >= schedule.duration) return null;
  const { steps } = schedule;
  let lo = 0;
  let hi = steps.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (steps[mid].start <= t) lo = mid; else hi = mid - 1;
  }
  return steps[lo];
}
