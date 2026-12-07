/* ============================================================
   PAGE: Sign up  (/signup · everyone)
   HTML iframe ID: #signupFrame  ←  iframes/signup.html
   ============================================================ */
import wixLocationFrontend from 'wix-location-frontend';
import { authentication } from 'wix-members-frontend';
import { session } from 'wix-storage-frontend';
import { registerWithRole, chooseMyRole, getMyRole } from 'backend/accounts.web';

import ppLocation from 'wix-location-frontend';

/* Arriving from a venue or talent page's "Create a couple account" pop-up:
   Couple is already chosen, and afterwards they go back to that listing. */
// …or from a link that names the type, e.g. the header's "Your Wedding" → /signup?as=couple
const preset = () => {
  const q = String((wixLocationFrontend.query || {}).as || '').toLowerCase();
  return session.getItem('signupRole') || (['couple', 'vendor', 'talent'].includes(q) ? q : '');
};
function goAfter(dashboard, role) {
  const back = session.getItem('returnTo');
  session.removeItem('returnTo'); session.removeItem('signupRole');
  wixLocationFrontend.to(back && role === 'couple' ? back : dashboard);
}

$w.onReady(() => {
  const frame = $w('#signupFrame');
  const send = m => frame.postMessage(m);

  /* Logging in from here: straight to their own dashboard,
     or to the account-type picker if they don't have one yet. */
  authentication.onLogin(async () => {
    const me = await getMyRole().catch(() => null);
    if (me && me.role) goAfter(me.dashboard, me.role);
    else send({ type: '3orsna:signupState', loggedIn: true, preset: preset() });
  });

  frame.onMessage(async ({ data: msg }) => {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case '3orsna:signupReady': {
        const me = await getMyRole().catch(() => ({ loggedIn: false }));
        if (me.loggedIn && me.role) { goAfter(me.dashboard, me.role); return; }
        send({ type: '3orsna:signupState', loggedIn: !!me.loggedIn, preset: preset() });
        break;
      }

      case '3orsna:signup': {
        const res = await registerWithRole(msg.data).catch(() => ({ ok: false, reason: 'network' }));
        if (!res.ok) { send({ type: '3orsna:signupFailed', reason: res.reason }); break; }
        if (res.sessionToken) {
          await authentication.applySessionToken(res.sessionToken);
          goAfter(res.dashboard, msg.data && msg.data.role);
        } else {
          send({ type: '3orsna:signupDone', status: res.status });     // PENDING: approval or email confirmation
        }
        break;
      }

      case '3orsna:chooseRole': {
        const res = await chooseMyRole(msg.role).catch(() => ({ ok: false, reason: 'network' }));
        if (res.ok) goAfter(res.dashboard, res.role || msg.role);
        else send({ type: '3orsna:signupFailed', reason: res.reason });
        break;
      }

      case '3orsna:login':
        authentication.promptLogin({ mode: 'login' }).catch(() => {});
        break;
    }
  });
});

// ----------------------------------------------------------------------------
// Real links: the iframe asks for the site's address so every link inside it
// shows the real URL (never the iframe's filesusr.com address), and asks the
// page to navigate when a link is clicked.
$w.onReady(() => {
    const ppFrame = $w('#signupFrame');
    ppFrame.onMessage(({ data: m }) => {
        if (!m || typeof m !== 'object') return;
        if (m.type === 'pp:needBase') ppFrame.postMessage({ type: 'pp:base', base: ppLocation.baseUrl });
        if (m.type === 'pp:go' && typeof m.path === 'string' && /^\/(?!\/)/.test(m.path)) ppLocation.to(m.path);
    });
});
