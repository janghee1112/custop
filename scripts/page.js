/**
 * 문서 페이지(privacy.html, support.html) 공용 스크립트.
 * 헤더의 다운로드 버튼이 홈과 같은 상태를 따르게 하고(site.config.js 의 download.url), 휴대폰 메뉴를 켠다.
 */
import { initDownload } from './download.js';
import { initNav } from './nav.js';

initDownload();
initNav();
