/* PAGE: My wedding — couple dashboard (/my-wedding · Members only)
   HTML iframe ID: #dashFrame  ←  iframes/couple-dashboard.html
   The same iframe shows the couple's shortlist: every venue and talent they've
   sent an enquiry to, with a status and notes (sl:* messages). */
import wixLocationFrontend from 'wix-location-frontend';
import { requireRole } from 'public/role-guard';
import { ROUTES as URLS } from 'public/routes';
import { getDashboard, setPublished } from 'backend/weddings.web';
import { shortlistList, shortlistUpdate } from 'backend/shortlist.web';

import ppLocation from 'wix-location-frontend';

const fail = (e) => ({ ok: false, error: String((e && e.message) || e) });

$w.onReady(() => {
  const frame = $w('#dashFrame');
  const allowed = requireRole('couple');                 // runs alongside; the listener is registered straight away
  const base = `${wixLocationFrontend.baseUrl.replace(/\/$/, '')}/invite/`;
  const send = async () => {
    const data = await getDashboard();
    if (data && data.slug) data.publicUrl = base + encodeURIComponent(data.slug);
    frame.postMessage({ type: '3orsna:dash', data });
  };
  frame.onMessage(async ({ data: msg }) => {
    if (!msg || typeof msg !== 'object') return;
    if (!(await allowed)) return;
    if (msg.type === '3orsna:dashReady' || msg.type === '3orsna:refresh') await send();
    if (msg.type === '3orsna:setPublished') { await setPublished(!!msg.on); await send(); }
    if (msg.type === '3orsna:nav') wixLocationFrontend.to(msg.to === 'guests' ? '/my-guests' : '/edit-wedding');

    /* Shortlist */
    const post = (m) => frame.postMessage(m);
    const list = async () => { const r = await shortlistList().catch(fail); post({ type: 'sl:data', ok: !!r.ok, items: r.items, error: r.error }); };
    switch (msg.type) {
      case 'sl:ready':
      case 'sl:refresh': return list();
      case 'sl:update': {
        const r = await shortlistUpdate(msg.id, msg.patch).catch(fail);
        return post({ type: 'sl:saved', ok: !!r.ok, id: msg.id, patch: msg.patch, error: r.error });
      }
      case 'sl:open':                                    // the listing's own page, e.g. /venues/terrace-gardens
        if (typeof msg.url === 'string' && /^\/[^/]/.test(msg.url)) wixLocationFrontend.to(msg.url);
        return;
    }
  });
});

// ----------------------------------------------------------------------------
// Real links: the iframe asks for the site's address so every link inside it
// shows the real URL (never the iframe's filesusr.com address), and asks the
// page to navigate when a link is clicked.
$w.onReady(() => {
    const ppFrame = $w('#dashFrame');
    ppFrame.onMessage(({ data: m }) => {
        if (!m || typeof m !== 'object') return;
        if (m.type === 'pp:needBase') ppFrame.postMessage({ type: 'pp:base', base: ppLocation.baseUrl });
        if (m.type === 'pp:go' && typeof m.path === 'string' && /^\/(?!\/)/.test(m.path)) ppLocation.to(m.path);
        if (m.type === 'pp:contact' && typeof m.url === 'string' && /^(tel:|mailto:|https:\/\/(wa\.me|api\.whatsapp\.com)\/)/i.test(m.url)) {   // Call / WhatsApp / Email: opened by the page
            ppFrame.postMessage({ type: 'pp:contactAck' });
            ppLocation.to(m.url);
        }
        // WhatsApp opened by the page: a tab opened from inside the iframe inherits its sandbox and WhatsApp refuses it.
        if (m.type === 'pp:open' && typeof m.url === 'string' && /^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(m.url)) ppLocation.to(m.url);
    });
});
