import { faq } from './site.config.js';

export function initFaq() {
  const root = document.querySelector('[data-faq]');
  if (!root) return;

  const items = faq.filter((item) => item.publish && item.a);
  root.replaceChildren(
    ...items.map((item) => {
      const details = document.createElement('details');
      details.className = 'faq__item';
      details.dataset.review = item.review; // 화면에는 드러나지 않는 검증 상태 표식

      const summary = document.createElement('summary');
      const question = document.createElement('span');
      question.textContent = item.q;
      const mark = document.createElement('span');
      mark.className = 'faq__mark';
      mark.setAttribute('aria-hidden', 'true');
      summary.append(question, mark);

      const answer = document.createElement('p');
      answer.className = 'faq__answer';
      answer.textContent = item.a;
      if (item.link) {
        const link = document.createElement('a');
        link.href = item.link.href;
        link.textContent = item.link.label;
        answer.append(' ', link);
      }

      details.append(summary, answer);
      return details;
    }),
  );
}
