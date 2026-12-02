/**
 * 펫 시연 재생기. 층이 둘이고 시계는 하나다.
 *
 *   펫 층     assets/pet 의 그림을 시간표(pet-timeline.js)대로 한 장씩 찍는다. 그림을 변형하지 않는다.
 *   균열 층   타격 순간부터 금이 뻗고, 펫이 돌아설 때 사라진다 (pet-cracks.js).
 *
 * 두 층 모두 재생 시각 head 하나로 그린다. render() 가 같은 호출 안에서 두 층을 함께 갱신하므로
 * 펫의 접촉 그림과 균열이 어긋날 수 없다. CSS 애니메이션이나 별도 타이머는 쓰지 않는다.
 *
 * 영역
 *   펫이 다니는 영역 = stage. 시간표의 좌표가 이 상자 기준이다. 펫은 이 상자의 오른쪽 밖에서
 *                      들어오고 나가며, 상자 밖 부분은 상자가 잘라낸다.
 *   균열이 보이는 영역 = 균열 캔버스의 상자. 캔버스는 자기 밖에 그릴 수 없으므로 균열은 구조상
 *                      이 상자를 넘지 못한다. stage 안에서 CSS 로 자리를 바꾸면 그대로 따라간다.
 */
import { buildPetSchedule, frameUrl, PET_CLIPS, stepAt } from './pet-timeline.js';
import { buildCracks, crackOpacity, drawCracks } from './pet-cracks.js';

// 탭이 가려졌다 돌아오면 프레임 간격이 길게 잡힌다. 건너뛰지 않고 멈췄던 자리에서 이어 간다
const MAX_FRAME_GAP_MS = 100;

const loadImage = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    image.decode?.().catch(() => {}); // 첫 프레임에서 끊기지 않게 미리 풀어 둔다. 끝나기를 기다리지는 않는다
    resolve(image);
  };
  image.onerror = () => reject(new Error(`펫 그림을 불러오지 못함: ${url}`));
  image.src = url;
});

export function createPetPlayer({ stage, petCanvas, crackCanvas, base = 'assets/pet', onEnd }) {
  const petCtx = petCanvas.getContext('2d');
  const crackCtx = crackCanvas.getContext('2d');

  let clips = null;
  let frames = null;      // frames[구간][번호] = 이미지 (투명한 그림은 null)
  let cracks = null;
  let schedule = null;
  let dpr = 1;

  let head = 0;           // 재생 시각 (ms). 시연 전체의 유일한 시간축
  let shown = false;      // false 면 무대가 비어 있다
  let playing = false;
  let last = 0;
  let raf = 0;
  let drawnStep = null;
  let cracksDrawn = false;

  async function load() {
    const entries = await Promise.all(PET_CLIPS.map(async (name) => {
      const response = await fetch(`${base}/${name}/animation.json`);
      if (!response.ok) throw new Error(`펫 데이터를 불러오지 못함: ${name}`);
      return [name, await response.json()];
    }));
    const loaded = Object.fromEntries(entries);
    const images = await Promise.all(PET_CLIPS.map((name) => Promise.all(
      loaded[name].frames.map((frame) => {
        const url = frameUrl(base, name, frame);
        return url ? loadImage(url) : null;
      }),
    )));
    clips = loaded;
    frames = Object.fromEntries(PET_CLIPS.map((name, i) => [name, images[i]]));
    cracks = buildCracks(clips.combo);
    layout();
  }

  const fit = (canvas) => {
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  };

  /** 무대 크기가 바뀌면 시간표를 다시 만든다. 도착 자리, 타격 지점, 균열이 같은 값에서 나온다. */
  function layout() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!clips || !width || !height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    fit(petCanvas);
    fit(crackCanvas);
    schedule = buildPetSchedule(clips, width, height);
    drawnStep = null;
    cracksDrawn = true;   // 캔버스 크기를 바꾸면 내용이 지워진다. 다음 render 가 다시 그리게 한다
    render(true);
  }

  function render(force = false) {
    if (!schedule) return;

    const step = shown ? stepAt(schedule, head) : null;
    if (force || step !== drawnStep) {
      petCtx.setTransform(1, 0, 0, 1, 0, 0);
      petCtx.clearRect(0, 0, petCanvas.width, petCanvas.height);
      const image = step && frames[step.clip][step.index];
      if (image) {
        const clip = clips[step.clip];
        const [anchorX, anchorY] = clip.foot_anchor_px ?? clip.origin_px;
        const [frameW, frameH] = clip.frame_size_px;
        const s = schedule.scale;
        petCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        petCtx.imageSmoothingQuality = 'high';
        petCtx.drawImage(image, step.x - anchorX * s, step.y - anchorY * s, frameW * s, frameH * s);
      }
      drawnStep = step;
    }

    const local = head - schedule.events.arrival;   // 콤보 안에서의 시각
    const opacity = shown ? crackOpacity(cracks, local) : 0;
    if (opacity > 0 || cracksDrawn) {
      crackCtx.setTransform(1, 0, 0, 1, 0, 0);
      crackCtx.clearRect(0, 0, crackCanvas.width, crackCanvas.height);
      cracksDrawn = opacity > 0;
      crackCanvas.style.opacity = cracksDrawn ? opacity.toFixed(3) : '';
      if (cracksDrawn) {
        // 원점을 펫의 도착 자리(발 기준점)에, 배율을 펫과 같게. 균열 캔버스가 무대보다 작으면 그만큼 밀어 준다
        const k = dpr * schedule.scale;
        crackCtx.setTransform(k, 0, 0, k,
          (schedule.arrival.x - crackCanvas.offsetLeft) * dpr,
          (schedule.arrival.y - crackCanvas.offsetTop) * dpr);
        drawCracks(crackCtx, cracks, local, schedule.scale);
      }
    }
  }

  function tick(now) {
    if (!playing) return;
    if (last) head += Math.min(now - last, MAX_FRAME_GAP_MS);
    last = now;
    if (head >= schedule.duration) {
      halt();
      shown = false;
      render();
      onEnd?.();
      return;
    }
    render();
    raf = requestAnimationFrame(tick);
  }

  function halt() {
    cancelAnimationFrame(raf);
    playing = false;
    last = 0;
  }

  /** 숫자(ms), 이벤트 이름(arrival, punch_one, punch_two, kick, exit_start), 또는 "kick+250" 을 시각으로 */
  const timeOf = (value) => {
    // 주소의 "kick+250" 은 "kick 250" 으로 읽힌다. 부호가 없으면 더하기로 본다
    const [, name, sign, offset] = /^([a-z_]+)\s*([+-])?\s*(\d+)?$/.exec(String(value).trim()) ?? [];
    if (name in schedule.events) return schedule.events[name] + (sign === '-' ? -1 : 1) * Number(offset ?? 0);
    return Number.isFinite(Number(value)) ? Number(value) : 0;
  };

  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(stage);
  else window.addEventListener('resize', layout);

  return {
    load,
    isPlaying: () => playing,
    /** 처음부터 재생. leadMs 만큼은 빈 무대로 기다린다 (같은 시간축의 음수 구간). */
    play(leadMs = 0) {
      if (!schedule) return;
      halt();
      head = -leadMs;
      shown = true;
      playing = true;
      render();
      raf = requestAnimationFrame(tick);
    },
    /** 멈추고 무대를 비운다 */
    stop() {
      halt();
      shown = false;
      render();
    },
    /** 한 시각에 멈춰 세운다 (점검용) */
    seek(value) {
      if (!schedule) return;
      halt();
      head = timeOf(value);
      shown = true;
      render();
    },
  };
}
