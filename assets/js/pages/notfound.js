import { boot, t, icon } from '../core.js';

boot({
  meta: () => ({ title: t('notFound') }),
  render: () => `
    <div class="not-found">
      <span class="not-found-number">404</span>
      <h1>${t('notFound')}</h1>
      <a class="button button-dark" href="index.html">${t('goHome')}${icon('arrow', 17)}</a>
    </div>`,
});
