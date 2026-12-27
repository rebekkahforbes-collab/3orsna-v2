/* PAGE: Guest list (/my-guests · Members only)
   HTML iframe ID: #guestsFrame  ←  iframes/guest-list.html
   Bulk WhatsApp sends go in batches of 20 so no backend call nears Wix's 14 s limit. */
import wixLocationFrontend from 'wix-location-frontend';
import { requireRole } from 'public/role-guard';
import { ROUTES as URLS } from 'public/routes';
import { listGuests, saveGuest, removeGuest, sendWhatsApp, linkReply, markShared, saveInviteMessage } from 'backend/guests.web';

import ppLocation from 'wix-location-frontend';

const BATCH = 20;

$w.onReady(() => {
  const frame = $w('#guestsFrame');
  const allowed = requireRole('couple');
  const post = (m) => frame.postMessage(m);
  const refresh = async () => post({ type: '3orsna:guests', data: await listGuests() });
  let sending = false;
  frame.onMessage(async ({ data: msg }) => {
    if (!msg || typeof msg !== 'object') return;
    if (!(await allowed)) return;
    switch (msg.type) {
      case '3orsna:guestsReady':
      case '3orsna:refresh':
        await refresh();
        break;
      case '3orsna:saveGuest': {
        const r = await saveGuest(msg.guest);
        post(r.ok ? { type: '3orsna:guestSaved', item: r.item, tempId: msg.tempId }
                  : { type: '3orsna:guestError', reason: r.reason, name: r.name, tempId: msg.tempId, id: msg.guest && msg.guest.id });
        break;
      }
      case '3orsna:removeGuest': {
        const r = await removeGuest(msg.id);
        post(r.ok ? { type: '3orsna:guestRemoved', id: r.id } : { type: '3orsna:guestError', reason: r.reason, id: msg.id });
        break;
      }
      case '3orsna:linkReply': {                       // a reply from someone not on the list → onto a guest
        const r = await linkReply(msg.rsvpId, msg.guestId || '').catch(() => ({ ok: false, reason: 'generic' }));
        if (!r.ok) post({ type: '3orsna:linkError', rsvpId: msg.rsvpId, reason: r.reason });
        await refresh();
        break;
      }
      case '3orsna:shared': {                           // shared from the couple's own WhatsApp
        const r = await markShared(msg.id).catch(() => null);
        if (r && r.ok) post({ type: '3orsna:guestSaved', item: r.item });
        break;
      }
      case '3orsna:openWa': {                          // Share on WhatsApp: record it, then open WhatsApp from the page
        if (typeof msg.url !== 'string' || !/^https:\/\/api\.whatsapp\.com\/send\?(phone=\d+&)?text=/.test(msg.url)) break;
        post({ type: '3orsna:waOpening' });
        if (msg.id) {
          const r = await markShared(msg.id).catch(() => null);
          if (r && r.ok) post({ type: '3orsna:guestSaved', item: r.item });
        }
        wixLocationFrontend.to(msg.url);
        break;
      }
      case '3orsna:saveMessage': {
        const r = await saveInviteMessage(msg.text).catch(() => null);
        post({ type: '3orsna:messageSaved', ok: !!(r && r.ok) });
        break;
      }
      case '3orsna:send': {
        if (sending) return;
        sending = true;
        const ids = msg.ids || [];
        let sent = 0, failed = 0, stopped = '';
        for (let i = 0; i < ids.length; i += BATCH) {
          const r = await sendWhatsApp(ids.slice(i, i + BATCH), msg.kind, msg.note || '').catch(() => ({ ok: false, reason: 'network' }));
          if (!r.ok) { stopped = r.reason; break; }
          sent += r.sent; failed += r.failed;
          post({ type: '3orsna:sendProgress', done: Math.min(ids.length, i + BATCH), total: ids.length, sent, failed, results: r.results });
        }
        post({ type: '3orsna:sendDone', sent, failed, total: ids.length, stopped });
        sending = false;
        await refresh();
        break;
      }
      case '3orsna:nav':
        wixLocationFrontend.to(msg.to === 'builder' ? '/edit-wedding' : URLS.coupleDashboard);
        break;
    }
  });
});

// ----------------------------------------------------------------------------
// Real links: the iframe asks for the site's address so every link inside it
// shows the real URL (never the iframe's filesusr.com address), and asks the
// page to navigate when a link is clicked.
$w.onReady(() => {
    const ppFrame = $w('#guestsFrame');
    ppFrame.onMessage(({ data: m }) => {
        if (!m || typeof m !== 'object') return;
        if (m.type === 'pp:needBase') ppFrame.postMessage({ type: 'pp:base', base: ppLocation.baseUrl });
        if (m.type === 'pp:go' && typeof m.path === 'string' && /^\/(?!\/)/.test(m.path)) ppLocation.to(m.path);
    });
});
