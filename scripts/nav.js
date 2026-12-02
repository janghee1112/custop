/**
 * 좁은 화면(599px 이하)의 헤더 메뉴. 메뉴 버튼을 누르면 헤더 아래로 링크 네 개가 펼쳐진다.
 * 링크를 누르거나, Esc, 바깥 클릭, 넓은 화면으로 바뀌면 닫힌다.
 * 스크립트가 없으면 메뉴 버튼은 숨은 채로 남고, 좁은 화면에서는 예전처럼 푸터 링크를 쓴다.
 */
export function initNav() {
  const header = document.querySelector('.site-header');
  const toggle = header?.querySelector('[data-nav-toggle]');
  const nav = header?.querySelector('[data-site-nav]');
  if (!toggle || !nav) return;

  const narrow = window.matchMedia('(max-width: 599px)');
  toggle.hidden = false;

  const set = (open) => {
    header.classList.toggle('is-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  };
  const isOpen = () => header.classList.contains('is-menu-open');

  toggle.addEventListener('click', () => set(!isOpen()));
  nav.addEventListener('click', (event) => { if (event.target.closest('a')) set(false); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) { set(false); toggle.focus(); }
  });
  document.addEventListener('click', (event) => {
    if (isOpen() && !header.contains(event.target)) set(false);
  });
  narrow.addEventListener('change', () => set(false));
}
