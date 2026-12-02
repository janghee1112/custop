/**
 * 지원 페이지의 문의 양식.
 * 답장 받을 이메일과 문의 내용을 site.config.js 의 contact.endpoint(Formspree)로 보낸다.
 * 문의를 받는 운영자 메일 주소는 Formspree 설정에만 있고, 이 코드와 응답 어디에도 나오지 않는다.
 *
 *   endpoint 가 있다      그 주소로 보낸다.
 *   endpoint 가 없다      공개 사이트: "문의 양식 준비 중", 버튼 비활성.
 *                         로컬(localhost): tools/serve.mjs 의 모의 발송(/__mock/contact)으로 보낸다.
 *
 * 로컬 점검용 주소
 *   /support.html                        모의 발송, 성공
 *   /support.html?contact-mock=fail      모의 발송, 서버 오류로 실패
 *   /support.html?contact-mock           endpoint 를 넣은 뒤에도 실제 대신 모의 발송
 */
import { contact } from './site.config.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const TEXT = {
  emailMissing: '답장 받을 이메일을 입력해 주세요.',
  emailInvalid: '이메일 형식을 확인해 주세요. 예: name@example.com',
  messageMissing: '문의 내용을 입력해 주세요.',
  sending: '보내는 중…',
  sent: '문의를 받았습니다. 답변은 입력하신 이메일로 보내드립니다.',
  failed: '문의를 보내지 못했습니다. 입력한 내용은 그대로 있으니 잠시 뒤 다시 보내 주세요.',
};

const form = document.querySelector('[data-contact-form]');
if (form) setup(form);

function resolveEndpoint() {
  const params = new URLSearchParams(location.search);
  const configured = typeof contact.endpoint === 'string' ? contact.endpoint.trim() : '';
  const usable = /^https:\/\/[^\s@]+$/.test(configured) ? configured : '';
  if (LOCAL && (!usable || params.has('contact-mock'))) {
    return params.get('contact-mock') === 'fail' ? '/__mock/contact?fail=1' : '/__mock/contact';
  }
  return usable;
}

function setup(form) {
  const email = form.elements.email;
  const message = form.elements.message;
  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;
  const status = form.querySelector('[data-contact-status]');
  const done = document.querySelector('[data-contact-done]');
  const endpoint = resolveEndpoint();
  let sending = false;

  if (!endpoint) {
    status.textContent = contact.pendingText;
    status.dataset.tone = 'pending';
    return; // 버튼은 마크업에서 비활성으로 시작한다
  }
  button.disabled = false;

  const fieldError = (input, text) => {
    const slot = document.getElementById(input.getAttribute('aria-describedby').split(' ')[0]);
    slot.textContent = text;
    slot.hidden = !text;
    input.setAttribute('aria-invalid', text ? 'true' : 'false');
  };

  const check = () => {
    const value = email.value.trim();
    const emailText = !value ? TEXT.emailMissing : EMAIL.test(value) ? '' : TEXT.emailInvalid;
    const messageText = message.value.trim() ? '' : TEXT.messageMissing;
    fieldError(email, emailText);
    fieldError(message, messageText);
    if (emailText) email.focus();
    else if (messageText) message.focus();
    return !emailText && !messageText;
  };

  // 한 번 오류를 보인 칸은 고치는 동안 바로 오류를 거둔다
  for (const input of [email, message]) {
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') !== 'true') return;
      const value = input.value.trim();
      const ok = input === email ? EMAIL.test(value) : Boolean(value);
      if (ok) fieldError(input, '');
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    status.textContent = '';
    delete status.dataset.tone;
    if (!check()) return;

    sending = true;
    button.disabled = true;
    button.textContent = TEXT.sending;
    form.setAttribute('aria-busy', 'true');

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email: email.value.trim(),      // Formspree 는 email 칸을 알림 메일의 Reply-To 로 쓴다
          message: message.value.trim(),
          _subject: contact.subject,
          _gotcha: form.elements._gotcha.value, // 자동 입력 방지용 숨은 칸
        }),
      });
      if (!response.ok) throw new Error(`contact ${response.status}`);

      form.reset();
      form.hidden = true;
      done.textContent = TEXT.sent;
      done.hidden = false;
      done.focus();
    } catch (error) {
      console.warn(error);
      status.textContent = TEXT.failed;
      status.dataset.tone = 'error';
      button.disabled = false;
    } finally {
      sending = false;
      button.textContent = label;
      form.removeAttribute('aria-busy');
    }
  });
}
