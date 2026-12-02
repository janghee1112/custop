/**
 * 사이트 설정 한곳 모음.
 * 출시 전후로 바뀌는 값(다운로드 주소, 실제 캡처, FAQ 문구)은 전부 여기서 고친다.
 */

/**
 * 지원 페이지의 문의 양식이 보내는 곳. 양식 서비스는 Formspree 를 쓴다.
 * TODO(출시): Formspree 에서 양식을 만든 뒤 받은 주소를 넣는다. 예: 'https://formspree.io/f/abcdwxyz'
 *   - 문의를 받을 메일 주소는 Formspree 대시보드에만 등록한다. 여기나 HTML 에 메일 주소를 쓰지 말 것.
 *     (formspree.io/메일주소 형태의 옛 주소도 쓰지 않는다. '@' 가 들어간 값은 무시된다)
 *   - 서비스를 바꾸면 privacy.html 의 '문의할 때' 항목도 함께 고친다.
 * null 인 동안 공개 사이트에서는 "문의 양식 준비 중" 이 보이고 버튼이 눌리지 않는다.
 * 로컬(localhost)에서는 null 이어도 tools/serve.mjs 의 모의 발송으로 시험할 수 있다.
 */
export const contact = {
  endpoint: null,
  subject: 'CUSTOP 문의',
  pendingText: '문의 양식 준비 중',
};

export const download = {
  url: 'https://github.com/janghee1112/custop/releases/download/v0.8.43/CUSTOP-0.8.43-macOS26-AppleSilicon.zip',
  label: 'macOS 다운로드',
  pendingText: '출시 준비 중',
  readyText: 'Apple Silicon(M 시리즈) · macOS 26 이상 · ZIP 152 MB',
};

export const assets = {
  /** 실제 세션 회고 화면 캡처. 예: { src: 'assets/activity.png', width: 2320, height: 1500, alt: '...' } */
  activityScreenshot: null,
  /** 실제 설정 화면 캡처. 형식은 위와 같다. */
  settingsScreenshot: null,
  /**
   * 게임 영상. 권리와 임베드 허용이 확인된 파일만 넣는다.
   * 예: { src: 'assets/game.mp4', poster: 'assets/game.jpg' }
   * null 이거나 재생에 실패하면 자체 제작 캔버스 모션(scripts/game-scene.js)이 나온다.
   */
  gameVideo: null,
};

/**
 * FAQ.
 * review: 'pending' 인 답은 현재 알고 있는 범위만 적은 것이다. 출시 전에 제품 담당자가 사실을 확인하고
 *         문구를 확정한 뒤 'verified' 로 바꾼다. publish: false 로 두면 페이지에 나오지 않는다.
 */
export const faq = [
  {
    q: '어떤 컴퓨터에서 사용할 수 있나요?',
    a: 'Apple Silicon(M 시리즈) 칩을 탑재한 Mac에서 macOS 26 이상을 사용하면 설치할 수 있습니다. 왼쪽 위 Apple 메뉴의 ‘이 Mac에 관하여’에서 칩과 macOS 버전을 확인하세요.',
    review: 'verified',
    publish: true,
  },
  {
    q: '웹사이트에서도 집중 관리를 할 수 있나요?',
    a: '아니요. CUSTOP은 컴퓨터에 설치해서 쓰는 앱입니다. 이 웹사이트는 앱을 소개하는 곳이며, 방문자의 화면을 보거나 분석하지 않습니다.',
    review: 'verified',
    publish: true,
  },
  {
    q: '같은 사이트에서 공부와 딴짓을 구분하나요?',
    a: '사이트 주소가 아니라 설정한 목표와 화면에 보이는 내용을 비교합니다. 같은 YouTube라도 강의와 게임 영상은 다르게 판단될 수 있고, 확신하기 어려운 경우는 판단 불확실로 따로 구분합니다.',
    review: 'verified',
    publish: true,
  },
  {
    q: '제 화면이 저장되거나 외부로 전송되나요?',
    a: 'AI 분석에 동의한 경우에만 목표와 앞에 있는 창의 보이는 부분이 CUSTOP 서버를 거쳐 OpenAI로 전송됩니다. 화면 이미지 원본은 세션 기록에 저장하지 않고, CUSTOP 서버도 저장하지 않습니다. 동의하지 않으면 타이머만 사용할 수 있습니다.',
    link: { href: 'privacy.html', label: '개인정보처리방침 보기' },
    review: 'verified', // 2026-11 앱 기준으로 확인. privacy.html 과 같은 내용을 유지할 것
    publish: true,
  },
  {
    q: '화면 관찰을 멈출 수 있나요?',
    a: '네. 앱에서 관찰을 중지하거나 세션을 끝내면 됩니다. macOS 시스템 설정에서 화면 기록 권한 자체를 거둘 수도 있습니다.',
    review: 'pending', // 앱 내 중지 동선 최종 확인 필요
    publish: true,
  },
  {
    q: 'AI가 잘못 판단하면 어떻게 되나요?',
    a: '판단은 화면 내용을 바탕으로 한 추정이라 틀릴 수 있습니다. 그래서 확신하기 어려운 활동은 관련이나 무관으로 단정하지 않고 판단 불확실로 나눠 둡니다.',
    review: 'pending', // 오판 정정 기능 유무 확인 필요
    publish: true,
  },
  {
    q: '세션이 끝나면 무엇을 확인할 수 있나요?',
    a: '세션 흐름과 주요 활동을 볼 수 있습니다. 기록 탭에서는 목표 관련 시간, 딴짓 시간, 판단이 어려웠던 시간과 화면을 관찰하지 못한 시간을 확인할 수 있습니다.',
    review: 'verified',
    publish: true,
  },

  // 아래는 사실이 확정되면 답을 쓰고 publish 를 켠다.
  { q: '요금은 어떻게 되나요?', a: '', review: 'pending', publish: false },
  { q: 'YouTube 영상을 자동으로 멈춰 주나요?', a: '', review: 'pending', publish: false },
  { q: '기록을 지우거나 특정 앱을 관찰에서 뺄 수 있나요?', a: '', review: 'pending', publish: false },
];
