/* ============================================================
   masterPage.js — site-wide page code (runs on every page)
   Header HTML element ID: #headerFrame  ←  header.html
   Footer HTML element ID: #footerFrame  ←  footer.html
   - Both iframes ask for the site's real address (pp:needBase) and a click on
     one of their links moves the page there (pp:go).
   - The header shows Log In, or My dashboard + Log out, and marks the page
     you are on.
   ============================================================ */
import ppLocation from 'wix-location-frontend';
import { authentication } from 'wix-members-frontend';
import { getMyRole } from 'backend/accounts.web';

function frame(id) {
    try { const f = $w(id); return f && typeof f.onMessage === 'function' ? f : null; } catch (e) { return null; }
}

function realLinks(f) {
    f.onMessage(({ data: m }) => {
        if (!m || typeof m !== 'object') return;
        if (m.type === 'pp:needBase') f.postMessage({ type: 'pp:base', base: ppLocation.baseUrl });
        if (m.type === 'pp:go' && typeof m.path === 'string' && /^\/(?!\/)/.test(m.path)) ppLocation.to(m.path);
        if (m.type === 'pp:contact' && typeof m.url === 'string' && /^(tel:|mailto:|https:\/\/(wa\.me|api\.whatsapp\.com)\/)/i.test(m.url)) {   // Call / WhatsApp / Email: opened by the page
            f.postMessage({ type: 'pp:contactAck' });
            ppLocation.to(m.url);
        }
    });
}

$w.onReady(() => {
    const header = frame('#headerFrame');
    const footer = frame('#footerFrame');
    if (footer) realLinks(footer);
    if (!header) return;
    realLinks(header);

    const path = () => '/' + (ppLocation.path || []).join('/');
    async function sendState() {
        const me = await getMyRole().catch(() => null);
        header.postMessage({
            type: 'hd:state',
            loggedIn: !!(me && me.loggedIn),
            role: (me && me.role) || '',
            admin: !!(me && me.admin),
            dashboard: (me && me.dashboard) || (me && me.loggedIn ? (me.signupPage || '/signup') : ''),
            path: path()
        });
    }

    header.onMessage(async ({ data: m }) => {
        if (!m || typeof m !== 'object') return;
        if (m.type === 'hd:ready') await sendState();
        if (m.type === 'hd:login') authentication.promptLogin({ mode: 'login' }).catch(() => {});
        if (m.type === 'hd:logout') { authentication.logout(); }
    });

    authentication.onLogin(() => { sendState(); });
    authentication.onLogout(() => { sendState(); ppLocation.to('/'); });
    ppLocation.onChange(() => { sendState(); });
});
