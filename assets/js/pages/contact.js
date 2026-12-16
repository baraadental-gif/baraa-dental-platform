import { boot, t, esc, icon, shared, safeHrefOf, et } from '../core.js';
import { getDirection } from '../i18n.js';

boot({
  page: 'contact',
  meta: () => ({ title: t('navContact'), description: t('contactDescription') }),

  render() {
    const contact = shared.settings?.contact ?? {};
    const channels = [
      { key: 'whatsappUrl', label: t('whatsapp'), icon: 'whatsapp', href: contact.whatsappUrl, note: '01' },
      { key: 'instagramUrl', label: t('instagram'), icon: 'instagram', href: contact.instagramUrl, note: '02' },
      { key: 'facebookUrl', label: t('facebook'), icon: 'facebook', href: contact.facebookUrl, note: '03' },
      { key: 'email', label: t('email'), icon: 'mail', href: contact.email ? `mailto:${contact.email}` : '', note: '04' },
    ].filter((channel) => channel.href);

    const panel = channels.length
      ? channels
          .map(
            (c) => `<a class="contact-channel" href="${esc(safeHrefOf(c.href))}" ${c.key === 'email' ? '' : 'target="_blank" rel="noreferrer"'}>
              <span class="contact-channel-icon">${icon(c.icon, 20)}</span>
              <span class="contact-channel-name">${esc(c.label)}</span>
              <span class="contact-channel-number">${c.note}</span>${icon('arrow', 16)}</a>`,
          )
          .join('')
      : `<div class="contact-empty">${icon('mail', 25)}<p>${esc(t('noContact'))}</p><span class="placeholder-badge">${esc(t('placeholderBadge'))}</span></div>`;

    return `
      <section class="contact-hero section" dir="${getDirection()}">
        <div class="content-width contact-hero-grid">
          <div class="contact-copy">
            <span class="eyebrow"${et('contactEyebrow')}><span class="eyebrow-dot"></span>${esc(t('contactEyebrow'))}</span>
            <h1${et('contactTitle')}>${esc(t('contactTitle'))}</h1>
            <p${et('contactDescription')}>${esc(t('contactDescription'))}</p>
            <div class="contact-flower" aria-hidden="true"><span></span><span></span><span></span><span></span><i></i></div>
          </div>
          <div class="contact-links-panel" data-eform="settings">
            <span class="contact-list-heading"${et('contactChannels')}>${esc(t('contactChannels'))}</span>
            ${panel}
          </div>
        </div>
      </section>
      <section class="contact-bottom section" dir="${getDirection()}">
        <div class="content-width contact-bottom-inner">
          <span${et('contactInterlude')}>${esc(t('contactInterlude'))}</span>${icon('spark', 21)}<span${et('contactWelcome')}>${esc(t('contactWelcome'))}</span>
        </div>
      </section>`;
  },
});
